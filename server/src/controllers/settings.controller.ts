import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { AutomationSettings } from '../models/AutomationSettings';
import { EmailAccount } from '../models/EmailAccount';
import { WhatsAppAccount } from '../models/WhatsAppAccount';
import { ConnectorConfiguration } from '../models/ConnectorConfiguration';
import { Job } from '../models/Job';
import { QueueService } from '../services/QueueService';
import { config } from '../config';
import { AutomationSettingsSchema } from '@autoapply/shared';

export class SettingsController {
  public static async getSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
    let settings = await AutomationSettings.findOne({ userId: req.userId });
    if (!settings) {
      settings = await AutomationSettings.create({
        userId: req.userId,
        organizationId: req.organizationId,
        enabled: false,
        autoApplyThreshold: 75,
        dailyApplicationLimit: 25,
        dailyEmailOutreachLimit: 15,
        dailyWhatsAppLimit: 10,
      });
    }

    res.json({ success: true, settings });
  }

  public static async updateSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
    const validated = AutomationSettingsSchema.parse(req.body);

    const settings = await AutomationSettings.findOneAndUpdate(
      { userId: req.userId },
      {
        userId: req.userId,
        organizationId: req.organizationId,
        ...validated,
      },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: 'Automation settings updated successfully',
      settings,
    });
  }

  public static async getIntegrationsHealth(req: AuthenticatedRequest, res: Response): Promise<void> {
    const [emailAccounts, whatsappAccount, queueHealth, jobCounts] = await Promise.all([
      EmailAccount.find({ userId: req.userId }).select('-smtpConfig.auth.passEncrypted -accessTokenEncrypted -refreshTokenEncrypted'),
      WhatsAppAccount.findOne({ userId: req.userId }).select('-accessTokenEncrypted'),
      QueueService.getInstance().getBackendHealth(),
      Job.aggregate([
        { $group: { _id: '$source', total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$isExpired', false] }, 1, 0] } }, lastDiscovered: { $max: '$discoveredAt' } } },
      ]),
    ]);

    const sourceMap = new Map<string, { total: number; active: number; lastDiscovered?: Date }>();
    for (const row of jobCounts) {
      sourceMap.set(row._id, { total: row.total, active: row.active, lastDiscovered: row.lastDiscovered });
    }

    const gmailAccount = emailAccounts.find((a) => a.provider === 'gmail' && a.isActive && a.isVerified);
    const smtpAccount = emailAccounts.find((a) => a.provider === 'smtp' && a.isActive && a.isVerified);
    const aiConfigured =
      (config.ai.provider === 'gemini' && Boolean(config.ai.geminiApiKey)) ||
      (config.ai.provider === 'openai' && Boolean(config.openai.apiKey));

    const connectors = [
      { id: 'greenhouse', name: 'Greenhouse Job Board API', category: 'ATS & Official Boards', mode: 'Public API', configured: true },
      { id: 'lever', name: 'Lever Postings API', category: 'ATS & Official Boards', mode: 'Public API', configured: true },
      { id: 'ashby', name: 'Ashby Public Job Postings', category: 'ATS & Official Boards', mode: 'Public API', configured: true },
      { id: 'workable', name: 'Workable Public Listings', category: 'ATS & Official Boards', mode: 'Public API', configured: true },
      { id: 'remotive', name: 'Remotive Remote API', category: 'Global Remote', mode: 'Public API', configured: true },
      { id: 'arbeitnow', name: 'Arbeitnow Tech API', category: 'Global Tech', mode: 'Public API', configured: true },
      { id: 'jobicy', name: 'Jobicy Remote API', category: 'Global Remote', mode: 'Public API', configured: true },
      { id: 'remoteok', name: 'RemoteOK Public API', category: 'Global Remote', mode: 'Public API', configured: true },
      { id: 'weworkremotely', name: 'WeWorkRemotely RSS', category: 'Global Remote', mode: 'Official RSS', configured: true },
      { id: 'ycombinator', name: 'HN / YC Hiring Feed', category: 'Startups', mode: 'Algolia API', configured: true },
      { id: 'wellfound', name: 'Wellfound Public Feed', category: 'Startups', mode: 'Public Feed', configured: true },
      { id: 'internshala', name: 'Internshala Public Feed', category: 'Internships', mode: 'Public Feed', configured: true },
      { id: 'linkedin', name: 'LinkedIn Jobs', category: 'Professional Network', mode: 'Manual Handoff Only', configured: false },
      { id: 'indeed', name: 'Indeed Global', category: 'Aggregator', mode: 'Requires Partner API', configured: false },
      { id: 'naukri', name: 'Naukri Enterprise', category: 'India Tech', mode: 'Requires Partner API', configured: false },
    ].map((c) => {
      const stats = sourceMap.get(c.id);
      return {
        ...c,
        activeJobs: stats?.active || 0,
        totalJobs: stats?.total || 0,
        lastSyncAt: stats?.lastDiscovered || null,
        status: c.configured ? (stats && stats.total > 0 ? 'connected' : 'ready') : 'requires_credentials',
      };
    });

    res.json({
      success: true,
      services: {
        gmailOAuth: {
          configured: Boolean(config.google.clientId && config.google.clientSecret),
          connected: Boolean(gmailAccount),
          email: gmailAccount?.emailAddress || null,
          lastSyncedAt: gmailAccount?.lastSyncedAt || null,
        },
        smtp: {
          configured: Boolean(config.email.smtpUser && config.email.smtpPass) || Boolean(smtpAccount),
          connected: Boolean(smtpAccount) || Boolean(config.email.smtpUser && config.email.smtpPass),
          email: smtpAccount?.emailAddress || (config.email.smtpUser || null),
        },
        whatsapp: {
          configured: Boolean(config.whatsapp.accessToken && config.whatsapp.phoneNumberId) || Boolean(whatsappAccount?.isVerified),
          connected: Boolean(whatsappAccount?.isVerified && whatsappAccount?.isActive),
          phoneNumberId: whatsappAccount?.phoneNumberId || null,
          businessPhoneNumber: whatsappAccount?.businessPhoneNumber || null,
        },
        aiEngine: {
          provider: config.ai.provider,
          model: config.ai.provider === 'gemini' ? config.ai.geminiModel : config.openai.model,
          connected: aiConfigured,
        },
        queueBackend: queueHealth,
      },
      connectors,
    });
  }
}
