import jwt from 'jsonwebtoken';
import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { JobMatchingService } from '../src/services/JobMatchingService';
import { JobDiscoveryService, DEFAULT_COMPANY_BOARDS } from '../src/services/JobDiscoveryService';
import { ApplicationSubmissionService } from '../src/services/ApplicationSubmissionService';
import { EmailNotificationService } from '../src/services/EmailNotificationService';
import { RecruiterOutreachService } from '../src/services/RecruiterOutreachService';
import { AutonomousHunterService } from '../src/services/AutonomousHunterService';
import { User } from '../src/models/User';
import { EmailAccount } from '../src/models/EmailAccount';
import { WhatsAppAccount } from '../src/models/WhatsAppAccount';
import { ConnectorConfiguration } from '../src/models/ConnectorConfiguration';
import { Job } from '../src/models/Job';
import { BackgroundTask } from '../src/models/BackgroundTask';
import { AutomationSettings } from '../src/models/AutomationSettings';
import { Application } from '../src/models/Application';
import { RecruiterContact } from '../src/models/RecruiterContact';
import { SchedulerState } from '../src/models/SchedulerState';

describe('Phase 0 Audit & Stabilization Regression Tests', () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. JobMatchingService Mathematical Consistency & Skill Normalization', () => {
    const matcher = new JobMatchingService();

    it('should NOT apply an artificial 85% skill-score floor when 4+ candidate skills exist but required job skills are missing', async () => {
      const profile: any = {
        userId: '507f1f77bcf86cd799439011',
        fullName: 'Test Candidate',
        headline: 'Full Stack Developer',
        country: 'India',
        currentLocation: 'Bengaluru',
        yearsOfExperience: 2,
        skills: [
          { name: 'React' },
          { name: 'Node.js' },
          { name: 'MongoDB' },
          { name: 'HTML' },
          { name: 'CSS' },
          { name: 'Git' },
        ],
        projects: [],
        workHistory: [],
        education: [],
        preferences: {
          desiredJobTitles: ['Full Stack Developer'],
          desiredCountries: ['India'],
          workplaceType: 'remote',
          workAuthorization: ['India'],
        },
      };

      const job: any = {
        _id: '607f1f77bcf86cd799439099',
        title: 'Full Stack Developer',
        company: 'Enterprise Cloud',
        location: 'Remote',
        country: 'India',
        workplaceType: 'remote',
        experienceLevel: 'mid',
        skillsRequired: ['React', 'Rust', 'Kubernetes', 'Terraform', 'Kafka', 'Go'],
        description: 'We use HTML, CSS, Git, Node.js in legacy tooling, primarily Rust, Kubernetes, Terraform, Kafka, Go.',
        save: async () => {},
      };

      const result = await matcher.evaluateMatch(profile, job);
      // Only 1 of 6 required skills ('React') matches; 1/6 * 35 = ~6 (must NOT be floored at 30/35!)
      expect(result.breakdown.skillsScore).toBeLessThanOrEqual(10);
      expect(result.matchedSkills).toContain('React');
      expect(result.missingSkills).toContain('Rust');
      expect(result.missingSkills).toContain('Go');
    });

    it('should prevent false-positive substring matches like JavaScript matching Java or MongoDB matching Go', async () => {
      const profile: any = {
        userId: '507f1f77bcf86cd799439011',
        fullName: 'JS Dev',
        headline: 'Frontend Developer',
        country: 'India',
        currentLocation: 'Delhi',
        yearsOfExperience: 1,
        skills: [{ name: 'JavaScript' }, { name: 'MongoDB' }, { name: 'React.js' }],
        projects: [],
        workHistory: [],
        education: [],
        preferences: { desiredJobTitles: ['Frontend Developer'], workplaceType: 'remote' },
      };

      const job: any = {
        _id: '607f1f77bcf86cd799439088',
        title: 'Backend Software Engineer',
        company: 'CoreBank',
        location: 'Remote',
        country: 'India',
        workplaceType: 'remote',
        experienceLevel: 'junior',
        skillsRequired: ['Java', 'Go', 'React'],
        description: 'Java and Go microservices with React admin dashboard.',
        save: async () => {},
      };

      const result = await matcher.evaluateMatch(profile, job);
      expect(result.matchedSkills).toContain('React');
      expect(result.missingSkills).toContain('Java');
      expect(result.missingSkills).toContain('Go');
    });

    it('should NOT award 100% location score when candidate currentLocation is empty', () => {
      const score = (matcher as any).calculateLocationScore(
        { currentLocation: '', country: '', preferences: { desiredCountries: [] } },
        { workplaceType: 'onsite', location: 'London, UK', country: 'United Kingdom' },
        10
      );
      expect(score).toBeLessThan(10);
    });
  });

  describe('2. Honest Connector Health & Settings Controller', () => {
    it('should report actual ConnectorConfiguration errors and unverified statuses rather than hardcoding configured: true', async () => {
      vi.spyOn(User, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439011',
        email: 'user@example.com',
        role: 'individual',
        isActive: true,
      } as any);

      vi.spyOn(EmailAccount, 'find').mockReturnValue({
        select: vi.fn().mockResolvedValue([]),
      } as any);
      vi.spyOn(WhatsAppAccount, 'findOne').mockReturnValue({
        select: vi.fn().mockResolvedValue(null),
      } as any);
      vi.spyOn(Job, 'aggregate').mockResolvedValue([]);
      vi.spyOn(ConnectorConfiguration, 'find').mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { source: 'wellfound', isEnabled: true, lastSyncStatus: 'failed', errorMessage: '403 Cloudflare' },
          { source: 'internshala', isEnabled: false, lastSyncStatus: 'idle' },
          { source: 'greenhouse', isEnabled: true, lastSyncStatus: 'success' },
        ]),
      } as any);

      const token = jwt.sign({ userId: '507f1f77bcf86cd799439011', role: 'individual' }, config.jwtSecret);
      const res = await request(app)
        .get('/api/settings/integrations')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      const wellfound = res.body.connectors.find((c: any) => c.id === 'wellfound');
      const internshala = res.body.connectors.find((c: any) => c.id === 'internshala');
      const linkedin = res.body.connectors.find((c: any) => c.id === 'linkedin');
      const naukri = res.body.connectors.find((c: any) => c.id === 'naukri');
      const greenhouse = res.body.connectors.find((c: any) => c.id === 'greenhouse');

      expect(wellfound.status).toBe('error');
      expect(wellfound.errorMessage).toBe('403 Cloudflare');
      expect(internshala.status).toBe('disabled');
      expect(internshala.configured).toBe(false);
      expect(linkedin.status).toBe('manual_handoff_only');
      expect(naukri.status).toBe('requires_credentials');
      expect(greenhouse.status).toBe('unverified');
    });
  });

  describe('3. Tenant Isolation & Explicit User Approval Enforcement', () => {
    it('should scope BackgroundTask queries in /api/jobs/autopilot/status to the authenticated userId', async () => {
      const uid = '507f1f77bcf86cd799439011';
      vi.spyOn(User, 'findById').mockResolvedValueOnce({
        _id: uid,
        email: 'user@example.com',
        role: 'individual',
        isActive: true,
      } as any);
      vi.spyOn(AutomationSettings, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Application, 'countDocuments').mockResolvedValueOnce(0);
      const taskFindSpy = vi.spyOn(BackgroundTask, 'find').mockReturnValue({
        sort: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
      } as any);
      const taskCountSpy = vi.spyOn(BackgroundTask, 'countDocuments').mockResolvedValueOnce(0);

      const token = jwt.sign({ userId: uid, role: 'individual' }, config.jwtSecret);
      const res = await request(app)
        .get('/api/jobs/autopilot/status')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(taskFindSpy).toHaveBeenCalledWith(expect.objectContaining({ userId: uid }));
      expect(taskCountSpy).toHaveBeenCalledWith(expect.objectContaining({ userId: uid }));
    });

    it('should NEVER fall back to another tenant EmailAccount in EmailNotificationService', async () => {
      const origUser = config.email.smtpUser;
      const origPass = config.email.smtpPass;
      config.email.smtpUser = '';
      config.email.smtpPass = '';

      try {
        const findOneSpy = vi.spyOn(EmailAccount, 'findOne').mockReturnValue({
          sort: vi.fn().mockResolvedValue(null),
        } as any);

        const result = await EmailNotificationService.getInstance().sendApplicationNotification({
          userId: 'user-tenant-a',
          recipientEmail: 'a@example.com',
          candidateName: 'Tenant A',
          jobTitle: 'Engineer',
          company: 'Acme',
          portal: 'greenhouse',
          matchScore: 85,
          confirmationId: 'CONF-1',
        });

        expect(result.success).toBe(false);
        expect(findOneSpy).toHaveBeenCalledWith({
          userId: 'user-tenant-a',
          isActive: true,
          isVerified: true,
        });
      } finally {
        config.email.smtpUser = origUser;
        config.email.smtpPass = origPass;
      }
    });

    it('should enforce userId ownership on RecruiterOutreachService.sendOutreachMessage', async () => {
      const findSpy = vi.spyOn(RecruiterContact, 'findOne').mockResolvedValueOnce(null);
      const service = new RecruiterOutreachService();
      await expect(
        service.sendOutreachMessage('user-a', 'recruiter-owned-by-b')
      ).rejects.toThrow('Recruiter contact not found');

      expect(findSpy).toHaveBeenCalledWith({
        _id: 'recruiter-owned-by-b',
        userId: 'user-a',
      });
    });

    it('should reject unapproved non-dry-run POST /api/applications/:id/submit with 400', async () => {
      const uid = '507f1f77bcf86cd799439011';
      const appId = '607f1f77bcf86cd799439055';
      vi.spyOn(User, 'findById').mockResolvedValueOnce({
        _id: uid,
        email: 'user@example.com',
        role: 'individual',
        isActive: true,
      } as any);
      vi.spyOn(Application, 'findOne').mockResolvedValueOnce({
        _id: appId,
        userId: uid,
        status: 'ready',
        approvedByUser: false,
      } as any);

      const token = jwt.sign({ userId: uid, role: 'individual' }, config.jwtSecret);
      const res = await request(app)
        .post(`/api/applications/${appId}/submit`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('approval is required');
    });
  });

  describe('4. ApplicationSubmissionService Idempotency & Uncertain Outcome Guards', () => {
    it('should return immediately without submitting when application is already applied', async () => {
      const subService = new ApplicationSubmissionService();
      const appliedDoc: any = {
        _id: '607f1f77bcf86cd799439077',
        userId: '507f1f77bcf86cd799439011',
        status: 'applied',
        submissionResult: { confirmationId: 'CONF-EXISTING', verified: true },
      };
      vi.spyOn(Application, 'findById').mockResolvedValueOnce(appliedDoc);
      const lockSpy = vi.spyOn(Application, 'findOneAndUpdate');

      const res = await subService.submitApplication(appliedDoc._id);
      expect(res.status).toBe('applied');
      expect(lockSpy).not.toHaveBeenCalled();
    });

    it('should refuse automatic re-submission of uncertainOutcome applications unless forceRetry is true', async () => {
      const subService = new ApplicationSubmissionService();
      const uncertainDoc: any = {
        _id: '607f1f77bcf86cd799439078',
        userId: '507f1f77bcf86cd799439011',
        status: 'manual_handoff',
        submissionResult: { uncertainOutcome: true },
      };
      vi.spyOn(Application, 'findById').mockResolvedValueOnce(uncertainDoc);
      const lockSpy = vi.spyOn(Application, 'findOneAndUpdate');

      const res = await subService.submitApplication(uncertainDoc._id);
      expect(res.status).toBe('manual_handoff');
      expect(lockSpy).not.toHaveBeenCalled();
    });
  });

  describe('5. Discovery Coverage & Distributed Scheduler', () => {
    it('should maintain extensible company board coverage across Greenhouse, Lever, Ashby, and Workable', () => {
      expect(DEFAULT_COMPANY_BOARDS.greenhouse.length).toBeGreaterThanOrEqual(10);
      expect(DEFAULT_COMPANY_BOARDS.lever.length).toBeGreaterThanOrEqual(5);
      expect(DEFAULT_COMPANY_BOARDS.ashby.length).toBeGreaterThanOrEqual(5);
      expect(DEFAULT_COMPANY_BOARDS.workable.length).toBeGreaterThanOrEqual(2);
    });

    it('should block loopback SSRF URLs in fetchPublicCareerPageJobs', async () => {
      const discovery = new JobDiscoveryService();
      const jobs = await discovery.fetchPublicCareerPageJobs([
        'http://127.0.0.1:5000/secret',
        'http://localhost:3000/internal',
        'http://169.254.169.254/latest/meta-data/',
      ]);
      expect(jobs).toEqual([]);
    });

    it('should return durable status from AutonomousHunterService', async () => {
      const hunter = AutonomousHunterService.getInstance();
      vi.spyOn(SchedulerState, 'findOne').mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      } as any);
      const status = await hunter.getDurableStatus();
      expect(status).toHaveProperty('isRunning');
      expect(status).toHaveProperty('totalCyclesExecuted');
    });
  });
});
