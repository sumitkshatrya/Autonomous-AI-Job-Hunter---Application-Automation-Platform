import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { AgentExecutionState, Application, AuditLog, User } from '../src/models';
import { AgentOrchestratorService } from '../src/services/AgentOrchestratorService';

describe('Phase 4 – Governed Autonomous AI Career Agents (11 Specialized Agents)', () => {
  const app = createApp();
  const orchestrator = AgentOrchestratorService.getInstance();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should register all 11 specialized agents with schemas, permissions, timeouts, retries, and cost caps', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);
    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'candidate', isActive: true } as any);

    const res = await request(app)
      .get('/api/agents/registry')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(11);
    const types = res.body.agents.map((a: any) => a.agentType);
    expect(types).toEqual([
      'career_profile',
      'job_research',
      'job_verification',
      'job_matching',
      'resume_intelligence',
      'application_generation',
      'application_submission',
      'recruiter_outreach',
      'email_intelligence',
      'interview_preparation',
      'career_analytics',
    ]);
    const subAgent = res.body.agents.find((a: any) => a.agentType === 'application_submission');
    expect(subAgent.requiresHumanApproval).toBe(true);
    expect(subAgent.maxRetries).toBe(0);
  });

  it('should enforce permissions check and daily AI cost budget limits', async () => {
    const userId = new mongoose.Types.ObjectId().toString();

    await expect(
      orchestrator.executeAgent({
        agentType: 'application_submission',
        userId,
        input: { applicationId: new mongoose.Types.ObjectId().toString() },
        grantedPermissions: ['jobs:read'],
      })
    ).rejects.toMatchObject({ statusCode: 403 });

    vi.spyOn(AgentExecutionState, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ costCreditsUsed: 98 }]),
      }),
    } as any);

    await expect(
      orchestrator.executeAgent({
        agentType: 'interview_preparation',
        userId,
        input: { jobTitle: 'MERN Engineer' },
      })
    ).rejects.toMatchObject({ statusCode: 429 });
  });

  it('should pause sensitive agents in awaiting_approval state until human approval is granted', async () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const appId = new mongoose.Types.ObjectId().toString();
    const execId = new mongoose.Types.ObjectId().toString();
    const token = jwt.sign({ userId, role: 'candidate' }, config.jwtSecret);

    vi.spyOn(User, 'findById').mockResolvedValue({ _id: userId, role: 'candidate', isActive: true } as any);
    vi.spyOn(AgentExecutionState, 'find').mockReturnValue({
      select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue([]) }),
    } as any);

    const createdDoc: any = {
      _id: execId,
      userId,
      agentType: 'application_submission',
      agentName: 'ApplicationSubmissionAgent',
      status: 'awaiting_approval',
      requiresHumanApproval: true,
      humanApproved: false,
      inputPayload: { applicationId: appId, dryRun: true },
      attemptsMade: 0,
      costCreditsUsed: 0,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(AgentExecutionState, 'create').mockResolvedValue(createdDoc);
    vi.spyOn(AuditLog, 'create').mockResolvedValue({ _id: 'a1' } as any);

    const executeRes = await request(app)
      .post('/api/agents/execute')
      .set('Authorization', `Bearer ${token}`)
      .send({
        agentType: 'application_submission',
        input: { applicationId: appId, dryRun: true },
        humanApproved: false,
      });

    expect(executeRes.status).toBe(202);
    expect(executeRes.body.awaitingApproval).toBe(true);
    expect(executeRes.body.execution.status).toBe('awaiting_approval');

    // Now test executing career_analytics & interview_preparation directly
    vi.spyOn(Application, 'countDocuments').mockResolvedValue(3);
    const analyticsDoc: any = {
      _id: new mongoose.Types.ObjectId(),
      status: 'running',
      attemptsMade: 0,
      costCreditsUsed: 0,
      save: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(AgentExecutionState, 'create').mockResolvedValue(analyticsDoc);

    const analyticsRes = await request(app)
      .post('/api/agents/execute')
      .set('Authorization', `Bearer ${token}`)
      .send({ agentType: 'career_analytics', input: {} });

    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.output.totalApps).toBe(3);
    expect(analyticsDoc.status).toBe('completed');
  });
});
