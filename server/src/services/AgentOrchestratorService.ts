import { JobDiscoveryService } from './JobDiscoveryService';
import { JobMatchingService } from './JobMatchingService';
import { ResumeIntelligenceService } from './ResumeIntelligenceService';
import { ApplicationGenerationService } from './ApplicationGenerationService';
import { ApplicationSubmissionService } from './ApplicationSubmissionService';
import { EmailMonitoringService } from './EmailMonitoringService';
import { CandidateProfile } from '../models/CandidateProfile';
import { AutomationSettings } from '../models/AutomationSettings';
import { Job } from '../models/Job';
import { Application } from '../models/Application';
import { AuditLog } from '../models/AuditLog';
import { JobSource } from '@autoapply/shared';
import { logger } from '../utils/logger';

export interface AgentRunResult {
  agentName: string;
  success: boolean;
  summary: string;
  data?: Record<string, any>;
  durationMs: number;
}

/**
 * Central AI Career Agent coordinating 9 specialized domain agents with strict factual guards,
 * execution limits, and persistent audit logging.
 */
export class AgentOrchestratorService {
  private static instance: AgentOrchestratorService;

  private discoveryService = new JobDiscoveryService();
  private matchingService = new JobMatchingService();
  private resumeService = new ResumeIntelligenceService();
  private generationService = new ApplicationGenerationService();
  private submissionService = new ApplicationSubmissionService();
  private emailMonitoringService = new EmailMonitoringService();

  private constructor() {}

  public static getInstance(): AgentOrchestratorService {
    if (!AgentOrchestratorService.instance) {
      AgentOrchestratorService.instance = new AgentOrchestratorService();
    }
    return AgentOrchestratorService.instance;
  }

  private async recordAgentAudit(
    agentName: string,
    userId: string | undefined,
    status: 'success' | 'failure',
    details: Record<string, any>
  ): Promise<void> {
    try {
      await AuditLog.create({
        userId: userId || undefined,
        action: `AGENT_${agentName.toUpperCase()}`,
        resourceType: 'AIAgent',
        status,
        details,
      });
    } catch {
      // Non-fatal if DB unavailable in unit tests
    }
  }

  /** 1. Job Research Agent */
  public async runJobResearchAgent(approvedSources?: JobSource[], userId?: string): Promise<AgentRunResult> {
    const start = Date.now();
    const res = await this.discoveryService.discoverAllJobs(approvedSources);
    const result: AgentRunResult = {
      agentName: 'JobResearchAgent',
      success: true,
      summary: `Discovered ${res.totalDiscovered} listings (${res.totalNew} new).`,
      data: res,
      durationMs: Date.now() - start,
    };
    await this.recordAgentAudit('JobResearchAgent', userId, 'success', result.data || {});
    return result;
  }

  /** 2. Job Verification Agent */
  public async runJobVerificationAgent(limit = 25, userId?: string): Promise<AgentRunResult> {
    const start = Date.now();
    const res = await this.discoveryService.verifyActiveListingsBatch(limit);
    const result: AgentRunResult = {
      agentName: 'JobVerificationAgent',
      success: true,
      summary: `Verified ${res.checked} listings (${res.expired} marked expired).`,
      data: res,
      durationMs: Date.now() - start,
    };
    await this.recordAgentAudit('JobVerificationAgent', userId, 'success', result.data || {});
    return result;
  }

  /** 3. Resume Intelligence Agent */
  public async runResumeIntelligenceAgent(rawText: string, userId?: string): Promise<AgentRunResult> {
    const start = Date.now();
    const parsed = await this.resumeService.analyzeResumeText(rawText);
    const result: AgentRunResult = {
      agentName: 'ResumeIntelligenceAgent',
      success: true,
      summary: `Extracted profile (${parsed.skills.length} skills, ${parsed.workHistory.length} roles).`,
      data: { completeness: parsed.completeness },
      durationMs: Date.now() - start,
    };
    await this.recordAgentAudit('ResumeIntelligenceAgent', userId, 'success', result.data || {});
    return result;
  }

  /** 4. Job Matching Agent */
  public async runJobMatchingAgent(userId: string, limit = 60): Promise<AgentRunResult> {
    const start = Date.now();
    const profile = await CandidateProfile.findOne({ userId });
    if (!profile) {
      return {
        agentName: 'JobMatchingAgent',
        success: false,
        summary: 'Candidate profile not found.',
        durationMs: Date.now() - start,
      };
    }

    const settings = await AutomationSettings.findOne({ userId });
    const sourceFilter =
      settings?.approvedSources && settings.approvedSources.length > 0
        ? { source: { $in: settings.approvedSources } }
        : {};
    const jobs = await Job.find({ isExpired: false, ...sourceFilter })
      .sort({ discoveredAt: -1 })
      .limit(limit);

    let evaluated = 0;
    let strongMatches = 0;
    for (const job of jobs) {
      const m = await this.matchingService.evaluateMatch(profile, job, settings);
      evaluated++;
      if (m.recommendation === 'strong_match') strongMatches++;
    }

    const result: AgentRunResult = {
      agentName: 'JobMatchingAgent',
      success: true,
      summary: `Evaluated ${evaluated} active jobs (${strongMatches} strong matches).`,
      data: { evaluated, strongMatches },
      durationMs: Date.now() - start,
    };
    await this.recordAgentAudit('JobMatchingAgent', userId, 'success', result.data || {});
    return result;
  }

  /** 5. Cover Letter Agent */
  public async runCoverLetterAgent(userId: string, jobId: string): Promise<AgentRunResult> {
    const start = Date.now();
    const [profile, job] = await Promise.all([
      CandidateProfile.findOne({ userId }),
      Job.findById(jobId),
    ]);
    if (!profile || !job) {
      return {
        agentName: 'CoverLetterAgent',
        success: false,
        summary: 'Missing candidate profile or job record.',
        durationMs: Date.now() - start,
      };
    }
    const letter = await this.generationService.generateCoverLetter(profile, job);
    return {
      agentName: 'CoverLetterAgent',
      success: true,
      summary: `Generated verified cover letter (${letter.length} chars).`,
      data: { length: letter.length, coverLetter: letter },
      durationMs: Date.now() - start,
    };
  }

  /** 6. Application Agent */
  public async runApplicationAgent(applicationId: string, userId?: string): Promise<AgentRunResult> {
    const start = Date.now();
    const app = await this.submissionService.submitApplication(applicationId);
    const result: AgentRunResult = {
      agentName: 'ApplicationAgent',
      success: app.status === 'applied',
      summary: `Application ${applicationId} finished with status '${app.status}'.`,
      data: {
        applicationId,
        status: app.status,
        confirmationId: app.submissionResult?.confirmationId,
        handoffReason: app.handoffReason,
      },
      durationMs: Date.now() - start,
    };
    await this.recordAgentAudit(
      'ApplicationAgent',
      userId || app.userId.toString(),
      app.status === 'applied' ? 'success' : 'failure',
      result.data || {}
    );
    return result;
  }

  /** 7 & 8. Email & Interview Intelligence Agents */
  public async runEmailAndInterviewAgents(userId: string): Promise<AgentRunResult> {
    const start = Date.now();
    try {
      const syncRes = await this.emailMonitoringService.syncUserGmailInbox(userId);
      const result: AgentRunResult = {
        agentName: 'EmailAndInterviewIntelligenceAgent',
        success: true,
        summary: `Processed ${syncRes.messagesProcessed} emails, detected ${syncRes.interviewsDetected} interview invites.`,
        data: syncRes,
        durationMs: Date.now() - start,
      };
      await this.recordAgentAudit('EmailIntelligenceAgent', userId, 'success', syncRes);
      return result;
    } catch (err: any) {
      return {
        agentName: 'EmailAndInterviewIntelligenceAgent',
        success: false,
        summary: err.message,
        durationMs: Date.now() - start,
      };
    }
  }

  /** 9. Career Analytics Agent */
  public async runCareerAnalyticsAgent(userId: string): Promise<AgentRunResult> {
    const start = Date.now();
    const [totalApps, appliedApps, interviews, offers] = await Promise.all([
      Application.countDocuments({ userId }),
      Application.countDocuments({ userId, status: { $in: ['applied', 'under_review', 'interview', 'offer', 'rejected'] } }),
      Application.countDocuments({ userId, status: 'interview' }),
      Application.countDocuments({ userId, status: 'offer' }),
    ]);

    const summary = {
      totalApps,
      appliedApps,
      interviews,
      offers,
      interviewRate: appliedApps > 0 ? Math.round((interviews / appliedApps) * 1000) / 10 : 0,
    };

    logger.debug(`[CareerAnalyticsAgent] Snapshot for ${userId}: ${JSON.stringify(summary)}`);
    return {
      agentName: 'CareerAnalyticsAgent',
      success: true,
      summary: `Computed career analytics (${appliedApps} submitted, ${interviews} interviews).`,
      data: summary,
      durationMs: Date.now() - start,
    };
  }
}
