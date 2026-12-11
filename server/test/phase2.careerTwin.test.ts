import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import {
  Application,
  CandidateFact,
  CandidateProfile,
  CareerMemory,
  DocumentGenerationHistory,
  FactVerification,
  Job,
  Resume,
  ResumeVersion,
  User,
} from '../src/models';
import { CareerTwinService } from '../src/services/CareerTwinService';
import { ResumeIntelligenceService } from '../src/services/ResumeIntelligenceService';

describe('Phase 2 – AI Career Twin & Resume Intelligence Engine', () => {
  const app = createApp();
  const resumeService = new ResumeIntelligenceService();
  const careerTwin = CareerTwinService.getInstance();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should compute accurate ATS score, keyword coverage, and missing skills without inventing facts', () => {
    const analysis = resumeService.analyzeResumeAgainstJob({
      resumeText:
        'Riya Sharma - Full Stack Engineer\nBuilt MERN Stack APIs handling 10k requests/day with 40% lower latency.\nGitHub: https://github.com/riya/app\nReact TypeScript Node.js MongoDB Express',
      candidateSkills: ['React', 'TypeScript', 'Node.js', 'MongoDB'],
      jobTitle: 'MERN Stack Developer',
      jobDescription:
        'Looking for React, TypeScript, Node.js, MongoDB, Docker, and Kubernetes skills with REST API optimization.',
      requiredSkills: ['React', 'TypeScript', 'Docker', 'Kubernetes'],
    });

    expect(analysis.atsScore).toBeGreaterThan(50);
    expect(analysis.matchedKeywords).toEqual(expect.arrayContaining(['React', 'TypeScript']));
    expect(analysis.missingSkills).toEqual(expect.arrayContaining(['Docker', 'Kubernetes']));
    expect(analysis.sectionChecks.some((c) => c.check === 'Quantified Impact Metrics' && c.passed)).toBe(true);
  });

  it('should compare two ResumeVersions side-by-side for ATS score delta and resolved missing keywords', () => {
    const v1: any = {
      _id: new mongoose.Types.ObjectId(),
      atsScore: 62,
      qualityScore: 70,
      highlightedSkills: ['React', 'JavaScript'],
      matchedKeywords: ['React'],
      missingKeywords: ['TypeScript', 'Docker'],
      tailoredHeadline: 'Frontend Developer',
      tailoredSummary: 'Summary v1',
      tailoredBulletPoints: [{ originalPoint: 'a', tailoredPoint: 'b' }],
    };

    const v2: any = {
      _id: new mongoose.Types.ObjectId(),
      atsScore: 84,
      qualityScore: 88,
      highlightedSkills: ['React', 'TypeScript', 'Node.js'],
      matchedKeywords: ['React', 'TypeScript'],
      missingKeywords: ['Docker'],
      tailoredHeadline: 'Full Stack MERN Developer',
      tailoredSummary: 'Summary v2 with TypeScript and Node.js',
      tailoredBulletPoints: [
        { originalPoint: 'a', tailoredPoint: 'b' },
        { originalPoint: 'c', tailoredPoint: 'd' },
      ],
    };

    const cmp = resumeService.compareResumeVersions(v1, v2);
    expect(cmp.atsScoreDelta).toBe(22);
    expect(cmp.qualityScoreDelta).toBe(18);
    expect(cmp.addedSkills).toEqual(expect.arrayContaining(['TypeScript', 'Node.js']));
    expect(cmp.removedSkills).toContain('JavaScript');
    expect(cmp.resolvedMissingKeywords).toContain('TypeScript');
    expect(cmp.headlineChanged).toBe(true);
  });

  it('should block hallucinated skills not backed by verified CandidateFacts or CandidateProfile', async () => {
    vi.spyOn(CandidateFact, 'find').mockResolvedValue([
      {
        category: 'skill',
        label: 'React',
        value: 'React (advanced)',
        structuredData: { name: 'React' },
        verificationStatus: 'verified',
      } as any,
      {
        category: 'project',
        label: 'Job Tracker App',
        value: 'Built with TypeScript and MongoDB',
        verificationStatus: 'verified',
      } as any,
    ]);

    const guard = await careerTwin.guardNoHallucinatedFacts(
      new mongoose.Types.ObjectId().toString(),
      ['React', 'TypeScript', 'QuantumRust', 'FakeBlockchainX'],
      ['React', 'Node.js']
    );

    expect(guard.factGrounded).toBe(false);
    expect(guard.verifiedOnlySkills).toEqual(['React', 'TypeScript']);
    expect(guard.blockedClaims).toEqual(['QuantumRust', 'FakeBlockchainX']);
  });

  it('should serve Career Twin GET, ATS analysis POST, and enforce user ownership on fact edits', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const otherUserId = new mongoose.Types.ObjectId().toString();
    const orgId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate', organizationId: orgId }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({
      _id: userId,
      role: 'candidate',
      isActive: true,
      organizationId: orgId,
    } as any);

    const mockMemory = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      headline: 'MERN Stack Developer',
      careerGoals: 'Join a Bengaluru product team',
      verifiedSkills: ['React', 'Node.js'],
      noticePeriodDays: 15,
      verifiedFactsCount: 4,
      pendingFactsCount: 1,
      totalApplicationsSubmitted: 2,
    };

    vi.spyOn(CareerMemory, 'findOne').mockResolvedValue(mockMemory as any);
    vi.spyOn(CandidateProfile, 'findOne').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      userId,
      fullName: 'Riya Sharma',
      headline: 'MERN Stack Developer',
      skills: [{ name: 'React' }, { name: 'Node.js' }],
      workHistory: [],
      projects: [],
      preferences: { noticePeriodDays: 15 },
    } as any);

    const sortLimitExec = (data: any[]) => ({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue(data),
      }),
    });
    const populateSortLimit = (data: any[]) => ({
      populate: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue(data),
        }),
      }),
    });
    const populateSortLimitSelect = (data: any[]) => ({
      populate: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            select: vi.fn().mockResolvedValue(data),
          }),
        }),
      }),
    });

    vi.spyOn(CandidateFact, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([
        {
          _id: new mongoose.Types.ObjectId(),
          category: 'skill',
          label: 'React',
          value: 'React',
          verificationStatus: 'verified',
        },
      ]),
    } as any);
    vi.spyOn(FactVerification, 'find').mockReturnValue(sortLimitExec([]) as any);
    vi.spyOn(DocumentGenerationHistory, 'find').mockReturnValue(populateSortLimit([]) as any);
    vi.spyOn(Application, 'find').mockReturnValue(populateSortLimitSelect([]) as any);
    vi.spyOn(ResumeVersion, 'find').mockReturnValue(populateSortLimit([]) as any);

    const twinRes = await request(app)
      .get('/api/profile/career-twin')
      .set('Authorization', `Bearer ${token}`);

    expect(twinRes.status).toBe(200);
    expect(twinRes.body.memory.careerGoals).toBe('Join a Bengaluru product team');
    expect(twinRes.body.facts).toHaveLength(1);

    // Cross-user fact tampering returns 404 (filtered by userId)
    const targetFactId = new mongoose.Types.ObjectId().toString();
    vi.spyOn(CandidateFact, 'findOne').mockImplementation(async (query: any) => {
      if (query.userId === otherUserId) return { _id: targetFactId, userId: otherUserId } as any;
      return null;
    });

    const tamperRes = await request(app)
      .patch(`/api/profile/facts/${targetFactId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'verified' });

    expect(tamperRes.status).toBe(404);

    // Resume Studio ATS analyze endpoint
    vi.spyOn(Resume, 'findOne').mockReturnValue({
      sort: vi.fn().mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        rawExtractedText: 'Riya Sharma\nReact Node.js TypeScript\nReduced latency by 35% https://github.com/riya',
      }),
    } as any);
    vi.spyOn(Job, 'findById').mockResolvedValue(null);
    vi.spyOn(DocumentGenerationHistory, 'create').mockResolvedValue({ _id: 'doc1' } as any);

    const analyzeRes = await request(app)
      .post('/api/profile/resume-studio/analyze')
      .set('Authorization', `Bearer ${token}`)
      .send({
        jobTitle: 'Backend Node Engineer',
        jobDescription: 'Seeking React and Node.js engineer with TypeScript and Redis queue experience.',
        requiredSkills: ['React', 'Node.js', 'Redis'],
      });

    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.analysis.matchedKeywords).toEqual(expect.arrayContaining(['React', 'Node.js']));
    expect(analyzeRes.body.analysis.missingSkills).toContain('Redis');
  });
});
