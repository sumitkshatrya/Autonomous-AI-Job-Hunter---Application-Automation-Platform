import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import {
  Application,
  CandidateProfile,
  CareerMemory,
  CareerRoadmap,
  InterviewSession,
  Job,
  RecruiterContact,
  SkillGapReport,
  User,
} from '../src/models';

describe('Phase 5 – Recruiter Hub, Interview Studio & Career Growth Engine', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should start an Interview Studio session and score candidate text/voice answers cleanly', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const sessionId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'candidate', isActive: true } as any);
    vi.spyOn(CandidateProfile, 'findOne').mockResolvedValue({
      _id: 'p1',
      userId,
      fullName: 'Neha Verma',
      skills: [{ name: 'React' }, { name: 'Node.js' }],
      projects: [{ name: 'Realtime Ledger API' }],
    } as any);
    vi.spyOn(CareerMemory, 'findOne').mockResolvedValue({
      verifiedSkills: ['React', 'Node.js', 'MongoDB'],
    } as any);

    const mockSession: any = {
      _id: sessionId,
      userId,
      targetRole: 'MERN Stack Developer',
      roundType: 'technical',
      status: 'in_progress',
      questions: [
        {
          questionId: 'q1',
          category: 'technical',
          question: 'How would you optimize Node.js under load?',
          focusArea: 'React',
        },
        {
          questionId: 'q2',
          category: 'hr',
          question: 'Tell me about a team conflict.',
          focusArea: 'STAR',
        },
      ],
      overallScore: 0,
      communicationScore: 0,
      technicalScore: 0,
      strengths: [],
      improvements: [],
      save: vi.fn().mockResolvedValue(true),
    };

    vi.spyOn(InterviewSession, 'create').mockResolvedValue(mockSession);

    const startRes = await request(app)
      .post('/api/career-studio/interviews/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ targetRole: 'MERN Stack Developer', roundType: 'technical' });

    expect(startRes.status).toBe(201);
    expect(startRes.body.session.questions.length).toBeGreaterThanOrEqual(2);

    vi.spyOn(InterviewSession, 'findOne').mockResolvedValue(mockSession);

    const ansRes = await request(app)
      .post(`/api/career-studio/interviews/${sessionId}/answer`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        questionId: 'q1',
        answer:
          'Situation: API P95 latency spiked. Task: Reduce response time. Action: Implemented Redis caching and MongoDB compound indexes. Result: Latency dropped by 60% from 250ms to 100ms across 10k requests.',
        inputMode: 'voice',
      });

    expect(ansRes.status).toBe(200);
    expect(ansRes.body.evaluation.communicationScore).toBeGreaterThanOrEqual(70);
    expect(ansRes.body.evaluation.technicalScore).toBeGreaterThanOrEqual(70);
    expect(ansRes.body.session.overallScore).toBeGreaterThanOrEqual(70);
  });

  it('should compute real Skill Gap Report and 30/60/90-day Career Roadmap from discovered Jobs', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'candidate', isActive: true } as any);
    vi.spyOn(CandidateProfile, 'findOne').mockResolvedValue({
      userId,
      skills: [{ name: 'React' }, { name: 'Node.js' }],
    } as any);
    vi.spyOn(CareerMemory, 'findOne').mockResolvedValue({
      verifiedSkills: ['React', 'Node.js'],
    } as any);

    vi.spyOn(Job, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { title: 'MERN Developer', skillsRequired: ['React', 'Node.js', 'Docker'] },
            { title: 'Full Stack Developer', skillsRequired: ['React', 'Docker', 'Redis'] },
          ]),
        }),
      }),
    } as any);

    vi.spyOn(SkillGapReport, 'create').mockImplementation(async (doc: any) => ({ _id: 'rep1', ...doc }));
    vi.spyOn(CareerRoadmap, 'create').mockImplementation(async (doc: any) => ({ _id: 'road1', ...doc }));

    const growthRes = await request(app)
      .post('/api/career-studio/growth/analyze')
      .set('Authorization', `Bearer ${token}`)
      .send({ targetRole: 'Full Stack Developer' });

    expect(growthRes.status).toBe(201);
    expect(growthRes.body.report.jobsAnalyzedCount).toBe(2);
    expect(growthRes.body.report.matchedSkills).toEqual(expect.arrayContaining(['React']));
    expect(growthRes.body.report.missingSkills).toEqual(expect.arrayContaining(['Docker']));
    expect(growthRes.body.roadmap.phases.map((p: any) => p.phase)).toEqual(['30_days', '60_days', '90_days']);
  });

  it('should compose recruiter follow-up draft strictly requiring human approval without sending', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const recId = new mongoose.Types.ObjectId().toString();
    const appId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'candidate', isActive: true } as any);
    vi.spyOn(CandidateProfile, 'findOne').mockResolvedValue({
      userId,
      fullName: 'Neha Verma',
      skills: [{ name: 'TypeScript' }, { name: 'React' }],
    } as any);
    vi.spyOn(RecruiterContact, 'findOne').mockResolvedValue({
      _id: recId,
      userId,
      name: 'Priya Menon',
      company: 'Razorpay',
    } as any);
    vi.spyOn(Application, 'findOne').mockReturnValue({
      populate: vi.fn().mockResolvedValue({
        _id: appId,
        jobId: { title: 'Frontend Engineer', company: 'Razorpay' },
      }),
    } as any);

    const draftRes = await request(app)
      .post('/api/career-studio/follow-up-draft')
      .set('Authorization', `Bearer ${token}`)
      .send({ recruiterId: recId, applicationId: appId, channel: 'email' });

    expect(draftRes.status).toBe(200);
    expect(draftRes.body.draft.requiresApproval).toBe(true);
    expect(draftRes.body.draft.subject).toContain('Razorpay');
    expect(draftRes.body.draft.body).toContain('Unsubscribe');
  });
});
