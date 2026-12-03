import { IScoringWeights, QueueName } from '../types';

export const DEFAULT_SCORING_WEIGHTS: IScoringWeights = {
  skills: 35,
  experience: 25,
  jobTitle: 15,
  location: 10,
  seniority: 10,
  keywords: 5,
};

export const DEFAULT_MATCH_THRESHOLD = 75;
export const DEFAULT_STRONG_MATCH_THRESHOLD = 85;

export const QUEUE_NAMES: Record<string, QueueName> = {
  JOB_DISCOVERY: 'job-discovery',
  JOB_VERIFICATION: 'job-verification',
  RESUME_PROCESSING: 'resume-processing',
  JOB_MATCHING: 'job-matching',
  COVER_LETTER_GENERATION: 'cover-letter-generation',
  APPLICATION_PREPARATION: 'application-preparation',
  APPLICATION_GENERATION: 'application-generation',
  APPLICATION_SUBMISSION: 'application-submission',
  RECRUITER_DISCOVERY: 'recruiter-discovery',
  EMAIL_OUTREACH: 'email-outreach',
  WHATSAPP_OUTREACH: 'whatsapp-outreach',
  EMAIL_MONITORING: 'email-monitoring',
  INTERVIEW_DETECTION: 'interview-detection',
  APPLICATION_TRACKING: 'application-tracking',
  NOTIFICATIONS: 'notifications',
  ANALYTICS: 'analytics',
};

export const APPLICATION_STATUSES = [
  'draft',
  'ready',
  'submitting',
  'applied',
  'failed',
  'manual_handoff',
  'under_review',
  'interview',
  'rejected',
  'offer',
  'withdrawn',
] as const;

export const JOB_SOURCES = [
  'greenhouse',
  'lever',
  'ashby',
  'workable',
  'remotive',
  'linkedin',
  'wellfound',
  'naukri',
  'internshala',
  'remotehunter',
  'instahyre',
  'indeed',
  'workindia',
  'ycombinator',
  'ziprecruiter',
  'glassdoor',
  'foundit',
  'cuvette',
  'hirist',
  'remoteco',
  'weworkremotely',
  'arbeitnow',
  'jobicy',
  'remoteok',
  'career_page',
  'manual',
  'licensed_api',
] as const;

export const DEFAULT_ONBOARDING_SUGGESTIONS = {
  jobRoles: [
    'MERN Stack Developer',
    'Full Stack Developer',
    'Frontend Developer',
    'React Developer',
    'Backend Developer',
    'Node.js Developer',
    'AI Full Stack Developer',
  ],
  experienceLevels: ['Internship', 'Fresher', 'Entry-level', 'Junior', '0-3 years'],
  locations: ['Remote Worldwide', 'Remote Anywhere', 'India', 'Delhi NCR', 'Bengaluru'],
  skills: [
    'React.js',
    'JavaScript',
    'HTML',
    'CSS',
    'Tailwind CSS',
    'Node.js',
    'Express.js',
    'MongoDB',
    'REST APIs',
    'MySQL',
    'Java',
    'Git',
    'GitHub',
  ],
} as const;
