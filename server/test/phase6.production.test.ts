import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import {
  AgentExecutionState,
  Application,
  ApprovedSnapshot,
  AuditLog,
  AutomationSettings,
  CandidateFact,
  CandidateProfile,
  CareerMemory,
  CareerRoadmap,
  DocumentGenerationHistory,
  EmailAccount,
  FactVerification,
  InterviewSession,
  Job,
  JobSearchPreference,
  Notification,
  OutreachMessage,
  RecruiterContact,
  Resume,
  ResumeVersion,
  SkillGapReport,
  Subscription,
  UsageEvent,
  User,
  WhatsAppAccount,
} from '../src/models';
import { BillingService } from '../src/services/BillingService';
import { JobMatchingService } from '../src/services/JobMatchingService';
import { sanitizeObject } from '../src/middleware/sanitize';

describe('Phase 6 – Billing, Security Hardening & Production Scalability', () => {
  const app = createApp();
  const billing = BillingService.getInstance();
  const matcher = new JobMatchingService();

  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  it('should sanitize NoSQL $-operator injections and prototype pollution keys', () => {
    const dirty: any = {
      email: 'user@example.com',
      password: { $ne: '' },
      nested: [{ $gt: 0, safeKey: 'ok' }],
    };
    Object.defineProperty(dirty, '__proto__', { value: { polluted: true }, enumerable: true });

    const sanitized = sanitizeObject(dirty);
    expect(sanitized.email).toBe('user@example.com');
    expect(sanitized.password).toEqual({});
    expect(sanitized.nested[0]).toEqual({ safeKey: 'ok' });
    expect((sanitized as any).polluted).toBeUndefined();
  });

  it('should expose Free/Starter/Pro/Premium INR billing plans, honest Razorpay status, and HMAC webhook verification', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);
    vi.spyOn(User, 'findById').mockImplementation((() => ({
      select: vi.fn().mockResolvedValue({
        _id: userId,
        subscriptionTier: 'starter',
        email: 'dev@example.com',
        fullName: 'Dev Kumar',
      }),
      role: 'candidate',
      isActive: true,
    })) as any);

    // Note: authenticateJwt awaits User.findById directly; handle both chained .select and direct await
    vi.spyOn(User, 'findById').mockReturnValue(
      Object.assign(
        Promise.resolve({ _id: userId, role: 'candidate', isActive: true, subscriptionTier: 'starter' }),
        {
          select: vi.fn().mockResolvedValue({
            _id: userId,
            subscriptionTier: 'starter',
            email: 'dev@example.com',
            fullName: 'Dev Kumar',
          }),
        }
      ) as any
    );

    const plansRes = await request(app).get('/api/billing/plans');
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.plans.map((p: any) => p.id)).toEqual(['free', 'starter', 'pro', 'premium']);
    expect(plansRes.body.razorpayConfigured).toBe(false);

    vi.spyOn(Subscription, 'findOne').mockReturnValue({
      sort: vi.fn().mockResolvedValue(null),
    } as any);
    vi.spyOn(AutomationSettings, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ dailyApplicationLimit: 20 }),
    } as any);
    vi.spyOn(Application, 'countDocuments').mockResolvedValue(4);
    vi.spyOn(AgentExecutionState, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ costCreditsUsed: 12 }]),
      }),
    } as any);
    vi.spyOn(UsageEvent, 'countDocuments').mockResolvedValue(5);

    const summaryRes = await request(app)
      .get('/api/billing/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.currentTier).toBe('starter');
    expect(summaryRes.body.razorpay.configured).toBe(false);
    expect(summaryRes.body.usage.applicationsToday).toBe(4);
    expect(summaryRes.body.usage.aiCreditsUsedToday).toBe(12);

    const checkoutRes = await request(app)
      .post('/api/billing/checkout')
      .set('Authorization', `Bearer ${token}`)
      .send({ tier: 'pro' });
    expect(checkoutRes.status).toBe(200);
    expect(checkoutRes.body.activated).toBe(false);
    expect(checkoutRes.body.paymentGatewayConfigured).toBe(false);

    // HMAC signature verification
    const secret = 'rzp_test_secret_12345';
    const rawBody = JSON.stringify({ event: 'payment.captured', notes: { userId, tier: 'pro' } });
    const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    expect(billing.verifyRazorpayWebhookSignature(rawBody, sig, secret)).toBe(true);
    expect(billing.verifyRazorpayWebhookSignature(rawBody, 'invalid_sig', secret)).toBe(false);
  });

  it('should support portable GDPR/DPDP JSON export and password-verified account deletion', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);
    const passwordHash = await bcrypt.hash('MyStrongPass@2026', 6);

    vi.spyOn(User, 'findById').mockReturnValue(
      Object.assign(
        Promise.resolve({ _id: userId, role: 'candidate', isActive: true, passwordHash }),
        {
          select: vi.fn().mockReturnValue({
            lean: vi.fn().mockResolvedValue({ _id: userId, email: 'user@example.com', fullName: 'Test User' }),
          }),
        }
      ) as any
    );

    const leanMock = (val: any) => ({ lean: vi.fn().mockResolvedValue(val) });
    vi.spyOn(CandidateProfile, 'findOne').mockReturnValue(leanMock({ fullName: 'Test User' }) as any);
    vi.spyOn(CareerMemory, 'findOne').mockReturnValue(leanMock({ verifiedSkills: ['React'] }) as any);
    vi.spyOn(CandidateFact, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(Resume, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(ResumeVersion, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(Application, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(InterviewSession, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(SkillGapReport, 'find').mockReturnValue(leanMock([]) as any);
    vi.spyOn(CareerRoadmap, 'find').mockReturnValue(leanMock([]) as any);

    const exportRes = await request(app)
      .get('/api/profile/export')
      .set('Authorization', `Bearer ${token}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.user.email).toBe('user@example.com');
    expect(exportRes.body.user.passwordHash).toBeUndefined();

    // Wrong password should be rejected with 401
    const wrongDel = await request(app)
      .delete('/api/profile/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmPassword: 'WrongPassword' });
    expect(wrongDel.status).toBe(401);

    // Valid password executes full cleanup
    const deleteModels = [
      CandidateProfile,
      CareerMemory,
      CandidateFact,
      FactVerification,
      DocumentGenerationHistory,
      AgentExecutionState,
      InterviewSession,
      SkillGapReport,
      CareerRoadmap,
      Resume,
      ResumeVersion,
      Application,
      ApprovedSnapshot,
      EmailAccount,
      WhatsAppAccount,
      JobSearchPreference,
      Subscription,
      AutomationSettings,
      OutreachMessage,
      RecruiterContact,
      Notification,
    ];
    for (const mdl of deleteModels) {
      vi.spyOn(mdl, 'deleteMany').mockResolvedValue({ deletedCount: 1 } as any);
    }
    vi.spyOn(User, 'deleteOne').mockResolvedValue({ deletedCount: 1 } as any);
    vi.spyOn(AuditLog, 'create').mockResolvedValue({ _id: 'aud' } as any);

    const okDel = await request(app)
      .delete('/api/profile/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ confirmPassword: 'MyStrongPass@2026' });
    expect(okDel.status).toBe(200);
    expect(okDel.body.deleted).toBe(true);
  });

  it('should execute simulated concurrency/load benchmark across 100, 500, 1,000, and 10,000 scoring operations within SLA', async () => {
    const profile: any = {
      userId: new mongoose.Types.ObjectId(),
      fullName: 'Arjun Nair',
      yearsOfExperience: 2,
      currentLocation: 'Bengaluru',
      country: 'India',
      skills: [{ name: 'React' }, { name: 'TypeScript' }, { name: 'Node.js' }, { name: 'MongoDB' }],
      preferences: {
        desiredJobTitles: ['Full Stack Developer', 'MERN Engineer'],
        desiredCountries: ['India', 'Remote'],
        workplaceType: 'remote',
        employmentTypes: ['full_time'],
        minSalary: 800000,
        currency: 'INR',
      },
    };
    const job: any = {
      _id: new mongoose.Types.ObjectId(),
      title: 'MERN Stack Engineer',
      skillsRequired: ['React', 'TypeScript', 'Node.js'],
      location: 'Bengaluru',
      country: 'India',
      workplaceType: 'remote',
      employmentType: 'full_time',
      experienceLevel: 'junior',
      minExperienceYears: 1,
      salaryAnnualInrMin: 900000,
      salaryAnnualInrMax: 1500000,
      salaryCurrency: 'INR',
      description: 'React TypeScript Node.js REST API engineering in Bengaluru or Remote India.',
    };

    const tiers = [100, 500, 1000, 10000];
    const timings: Record<number, number> = {};

    for (const count of tiers) {
      const start = performance.now();
      let lastScore = 0;
      for (let i = 0; i < count; i++) {
        const res = await matcher.evaluateMatch(profile, job);
        lastScore = res.matchScore;
      }
      const elapsedMs = performance.now() - start;
      timings[count] = Math.round(elapsedMs * 100) / 100;
      expect(lastScore).toBeGreaterThan(70);
      expect(elapsedMs).toBeLessThan(3000);
    }

    console.log(`[Phase 6 Benchmark] JobMatchingService CPU timings (ms): ${JSON.stringify(timings)}`);
  });
});
