import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Job } from '../models/Job';
import { AutomationSettings } from '../models/AutomationSettings';
import { CandidateProfile } from '../models/CandidateProfile';
import { BackgroundTask } from '../models/BackgroundTask';
import { Application } from '../models/Application';
import { JobDiscoveryService } from '../services/JobDiscoveryService';
import { AutonomousHunterService } from '../services/AutonomousHunterService';
import { QueueService } from '../services/QueueService';
import { JobQuerySchema, QUEUE_NAMES } from '@autoapply/shared';
import { AuthenticatedRequest } from '../middleware/auth';

const discoveryService = new JobDiscoveryService();
const autopilotService = AutonomousHunterService.getInstance();
const queueService = QueueService.getInstance();

export class JobsController {
  public static async listJobs(req: Request, res: Response): Promise<void> {
    const query = JobQuerySchema.parse(req.query);

    const filter: Record<string, any> = { isExpired: false };

    if (query.query) {
      filter.$or = [
        { title: { $regex: query.query, $options: 'i' } },
        { company: { $regex: query.query, $options: 'i' } },
        { skillsRequired: { $regex: query.query, $options: 'i' } },
      ];
    }

    if (query.country) {
      filter.country = { $regex: query.country, $options: 'i' };
    }

    if (query.workplaceType && query.workplaceType !== 'any') {
      filter.workplaceType = query.workplaceType;
    }

    if (query.source) {
      filter.source = query.source;
    }

    const [total, jobs] = await Promise.all([
      Job.countDocuments(filter),
      Job.find(filter)
        .select('-rawData -description -requirements -benefits -embedding')
        .sort({ discoveredAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
    ]);

    res.json({
      success: true,
      jobs,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  }

  public static async getJobById(req: Request, res: Response): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid job ID' });
      return;
    }
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    res.json({ success: true, job });
  }

  public static async verifyJob(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ success: false, message: 'Invalid job ID' });
      return;
    }
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    const result = await discoveryService.verifyJobListing(job);
    res.json({
      success: true,
      verification: result,
      job,
    });
  }

  public static async triggerDiscovery(req: AuthenticatedRequest, res: Response): Promise<void> {
    const [settings, profile] = await Promise.all([
      req.userId ? AutomationSettings.findOne({ userId: req.userId }).lean() : null,
      req.userId ? CandidateProfile.findOne({ userId: req.userId }).select('currentLocation preferences').lean() : null,
    ]);

    const approved = settings?.approvedSources?.length ? (settings.approvedSources as any) : undefined;
    const searchPrefs = {
      keywords: profile?.preferences?.desiredJobTitles?.[0],
      location: profile?.preferences?.desiredCountries?.[0] || profile?.currentLocation,
    };

    const result = await discoveryService.discoverAllJobs(approved, searchPrefs);
    res.json({
      success: true,
      message: `Job discovery completed. Discovered: ${result.totalDiscovered}, New: ${result.totalNew}`,
      ...result,
    });
  }

  public static async getAutopilotStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    const [engineStatus, settings, queueBackend, pendingHandoffs, failedTasks, activeWorkers] = await Promise.all([
      autopilotService.getDurableStatus(),
      AutomationSettings.findOne({ userId }),
      queueService.getBackendHealth(),
      Application.countDocuments({ userId, status: 'manual_handoff' }),
      BackgroundTask.find({ userId, status: { $in: ['failed', 'dead_letter'] } })
        .sort({ updatedAt: -1 })
        .limit(10),
      BackgroundTask.countDocuments({ userId, status: 'processing' }),
    ]);

    res.json({
      success: true,
      autopilot: {
        ...engineStatus,
        userEnabled: settings?.enabled ?? false,
        lastUserRunAt: settings?.lastAutonomousRunAt || engineStatus.lastRunAt,
        pendingManualHandoffs: pendingHandoffs,
        activeBackgroundTasks: activeWorkers,
      },
      workerHealth: {
        ...queueBackend,
        activeTasks: activeWorkers,
        failedAlerts: failedTasks,
      },
    });
  }

  public static async triggerAutopilotCycle(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    await queueService.addJob(
      QUEUE_NAMES.JOB_DISCOVERY,
      'manual-autopilot-cycle',
      { userId },
      { userId, jobId: `autopilot:${userId}:${Math.floor(Date.now() / 60000)}` }
    );

    // Execute user-scoped autonomous cycle asynchronously
    autopilotService.executeAutonomousCycle(userId).catch(() => {});

    res.json({
      success: true,
      message: 'Autonomous job discovery, matching, and application cycle initiated for your account.',
    });
  }

  public static async toggleAutopilot(req: AuthenticatedRequest, res: Response): Promise<void> {
    const enabled = Boolean(req.body?.enabled);

    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.userId },
      { $set: { enabled } },
      { upsert: true, new: true }
    );

    if (enabled && !autopilotService.getStatus().isRunning) {
      autopilotService.startAutopilotLoop();
    }

    res.json({
      success: true,
      message: `Autopilot ${enabled ? 'enabled' : 'paused'} for your account.`,
      autopilot: {
        ...autopilotService.getStatus(),
        userEnabled: settings.enabled,
      },
    });
  }

  public static async stopAllTasks(req: AuthenticatedRequest, res: Response): Promise<void> {
    const userId = req.userId!;
    await AutomationSettings.findOneAndUpdate(
      { userId },
      { $set: { enabled: false } },
      { upsert: true }
    );
    const canceledCount = await queueService.cancelUserPendingTasks(userId);
    if (req.user?.role === 'admin') {
      autopilotService.stopAutopilotLoop();
    }

    res.json({
      success: true,
      message: `Autopilot stopped and ${canceledCount} pending background task(s) canceled.`,
      canceledCount,
    });
  }
}
