import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import {
  Application,
  ApprovedSnapshot,
  AuditLog,
  CandidateProfile,
  CareerMemory,
  Job,
  ResumeVersion,
  User,
} from '../src/models';
import { ApplicationSubmissionService } from '../src/services/ApplicationSubmissionService';

describe('Phase 3 – Application Automation Engine & Chrome Extension MV3', () => {
  const app = createApp();
  const submissionService = new ApplicationSubmissionService();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should validate eligibility and abort expired jobs prior to submission', async () => {
    const profile: any = {
      fullName: 'Aarav Patel',
      email: 'aarav@example.com',
      yearsOfExperience: 1,
      skills: [{ name: 'React' }, { name: 'Node.js' }],
    };
    const expiredJob: any = {
      _id: new mongoose.Types.ObjectId(),
      isExpired: true,
      listingStatus: 'expired',
      applicationUrl: 'https://boards.greenhouse.io/acme/jobs/1',
      skillsRequired: ['React', 'Kubernetes'],
      minExperienceYears: 4,
    };

    const eligibility = submissionService.validateEligibility(profile, expiredJob);
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.blockers[0]).toContain('expired');
    expect(eligibility.warnings.length).toBeGreaterThan(0);

    const avail = await submissionService.revalidateJobAvailability(expiredJob);
    expect(avail.available).toBe(false);
  });

  it('should enforce per-domain hourly rate limit on external ATS domains', async () => {
    vi.spyOn(Job, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: new mongoose.Types.ObjectId() }]),
      }),
    } as any);
    vi.spyOn(Application, 'countDocuments').mockResolvedValue(10);

    const blocked = await submissionService.checkDomainRateLimit('https://boards.greenhouse.io/stripe/jobs/99');
    expect(blocked.allowed).toBe(false);
    expect(blocked.domain).toBe('boards.greenhouse.io');
    expect(blocked.recentCount).toBe(10);

    const localAllowed = await submissionService.checkDomainRateLimit('http://127.0.0.1:4500/apply');
    expect(localAllowed.allowed).toBe(true);
  });

  it('should classify retry policies correctly for transient errors vs CAPTCHA/handoff', () => {
    const transient = submissionService.classifyRetryPolicy(
      { success: false, httpStatus: 503, logs: [] },
      1
    );
    expect(transient.retryable).toBe(true);
    expect(transient.nextRetryAt).toBeInstanceOf(Date);

    const handoff = submissionService.classifyRetryPolicy(
      { success: false, requiresManualHandoff: true, handoffReason: 'CAPTCHA detected', logs: [] },
      1
    );
    expect(handoff.retryable).toBe(false);

    const capReached = submissionService.classifyRetryPolicy(
      { success: false, httpStatus: 500, logs: [] },
      3
    );
    expect(capReached.retryable).toBe(false);
  });

  it('should expose handoff queue, eligibility preview, extension autofill, and extension sync APIs', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const orgId = new mongoose.Types.ObjectId().toString();
    const appId = new mongoose.Types.ObjectId().toString();
    const jobId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate', organizationId: orgId }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'candidate',
      isActive: true,
      organizationId: orgId,
    } as any);

    // 1. Handoff queue endpoint
    vi.spyOn(Application, 'find').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue([
            {
              _id: appId,
              status: 'manual_handoff',
              handoffReason: 'reCAPTCHA requires manual user verification',
            },
          ]),
        }),
      }),
    } as any);

    const queueRes = await request(app)
      .get('/api/applications/handoff-queue')
      .set('Authorization', `Bearer ${token}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.count).toBe(1);

    // 2. Eligibility & preview endpoint
    vi.spyOn(Application, 'findOne').mockResolvedValue({
      _id: appId,
      userId,
      jobId,
      coverLetter: 'Dear Hiring Team...',
      answers: [{ question: 'Authorized?', answer: 'Yes' }],
      submissionMethod: 'greenhouse_api',
      timeline: [],
      save: vi.fn().mockResolvedValue(true),
    } as any);
    vi.spyOn(CandidateProfile, 'findOne').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      userId,
      fullName: 'Aarav Patel',
      email: 'aarav@example.com',
      phone: '+91-9999999999',
      currentLocation: 'Bengaluru',
      country: 'India',
      headline: 'MERN Engineer',
      yearsOfExperience: 1,
      skills: [{ name: 'React' }],
      preferences: { noticePeriodDays: 15, workAuthorization: ['India Citizen'] },
    } as any);
    vi.spyOn(Job, 'findById').mockResolvedValue({
      _id: jobId,
      title: 'Frontend Engineer',
      company: 'Acme',
      isExpired: false,
      listingStatus: 'active',
      skillsRequired: ['React'],
      applicationUrl: 'https://boards.greenhouse.io/acme/jobs/100',
    } as any);
    vi.spyOn(ApprovedSnapshot, 'findOne').mockReturnValue({
      sort: vi.fn().mockResolvedValue({ _id: 'snap1', consentGiven: true }),
    } as any);
    vi.spyOn(Job, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
    } as any);

    const eligRes = await request(app)
      .post(`/api/applications/${appId}/eligibility-check`)
      .set('Authorization', `Bearer ${token}`);
    expect(eligRes.status).toBe(200);
    expect(eligRes.body.eligibility.eligible).toBe(true);
    expect(eligRes.body.approvedSnapshotPresent).toBe(true);

    // 3. Extension autofill profile endpoint
    vi.spyOn(CareerMemory, 'findOne').mockResolvedValue({
      noticePeriodDays: 15,
      workAuthorization: ['India Citizen'],
      verifiedSkills: ['React', 'TypeScript'],
    } as any);
    vi.spyOn(ResumeVersion, 'findOne').mockReturnValue({
      sort: vi.fn().mockResolvedValue({ _id: 'ver123', tailoredSummary: 'MERN summary' }),
    } as any);

    const autoRes = await request(app)
      .get('/api/applications/extension/autofill-profile')
      .set('Authorization', `Bearer ${token}`);
    expect(autoRes.status).toBe(200);
    expect(autoRes.body.autofill.firstName).toBe('Aarav');
    expect(autoRes.body.autofill.skills).toEqual(['React', 'TypeScript']);

    // 4. Extension submission sync endpoint
    vi.spyOn(AuditLog, 'create').mockResolvedValue({ _id: 'audit1' } as any);
    const syncRes = await request(app)
      .post('/api/applications/extension/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({
        applicationId: appId,
        jobUrl: 'https://boards.greenhouse.io/acme/jobs/100',
        atsProvider: 'greenhouse',
        confirmationId: 'GH-CONF-8899',
        submittedByUser: true,
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.synced).toBe(true);
    expect(syncRes.body.receiptHash).toBeTruthy();
  });

  it('should ship a valid Manifest V3 Chrome Extension targeting permitted Greenhouse and Lever workflows', () => {
    const manifestPath = path.resolve(process.cwd(), 'extension', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.background.service_worker).toBe('background.js');
    expect(manifest.host_permissions).toEqual(
      expect.arrayContaining(['https://boards.greenhouse.io/*', 'https://jobs.lever.co/*'])
    );
  });
});
