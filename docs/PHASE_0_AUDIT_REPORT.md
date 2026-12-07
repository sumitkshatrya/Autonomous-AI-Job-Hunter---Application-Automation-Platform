# Phase 0 – Complete Project Audit & Stabilization Report

**Branch:** `feature/autoapply-ai-v2`  
**Audit Date:** 2026-12-07  
**Status:** Completed & Verified

---

## 1. Executive Summary

A full-repository audit was executed across Frontend (`client/`), Backend (`server/`), Workers (`workers/`), Shared Contracts (`shared/`), Database Schemas (`server/src/models/`), AI Integrations (`AIService.ts`), Automation Engines (`JobDiscoveryService.ts`, `JobMatchingService.ts`, `ApplicationSubmissionService.ts`, `AutonomousHunterService.ts`), and Deployment/CI configurations (`render.yaml`, `docker-compose.yml`, `.github/workflows/ci.yml`).

All 7 critical issues identified in the audit checklist—plus additional tenant-isolation, UI rendering, dry-run mutation, and AI fallback defects discovered during inspection—have been remediated and verified with regression tests.

---

## 2. Critical Audit Findings & Remediations

### Finding P0-01: Artificial Skill-Score Floor & False-Positive Substring Matching
- **File:** `server/src/services/JobMatchingService.ts`
- **Issue:**
  1. `evaluateMatch()` enforced `if (matchedSkillsRaw.length >= 4 && skillMatchRatio < 0.85) skillMatchRatio = Math.max(skillMatchRatio, 0.85)`, artificially inflating skill scores to ≥85% even when most required job skills were missing.
  2. When `job.skillsRequired` was empty, 4+ heuristic hits forced `skillMatchRatio = 1.0`.
  3. Substring checks (`cand.includes(reqSkill) || reqSkill.includes(cand)`) caused false positives (e.g., `JavaScript` matching `Java`, `MongoDB` matching `Go`).
  4. `calculateLocationScore()` checked `job.location.toLowerCase().includes(profile.currentLocation.toLowerCase())` without guarding against an empty `currentLocation` (`"".includes("") === true`).
- **Business Impact:** Candidates were shown inflated match scores and auto-applied to roles where critical required skills were absent or locations mismatched.
- **Fix Implemented:**
  - Removed the `>= 4` skill-score floor and the `0.1` zero-match floor.
  - Added deterministic skill normalization (`normalizeSkill`) for aliases (`React.js` ↔ `React`, `Node.js` ↔ `Node`, `TypeScript` ↔ `TS`) and boundary-safe matching (`isSkillMentionedInText`).
  - Extracted structured skills from JD text (`extractSkillsFromText`) when `skillsRequired` is empty so the denominator remains grounded.
  - Guarded `calculateLocationScore()` against empty `currentLocation` and `country`, and zeroed `calculateExperienceScore()` when `candidateYears <= 0` for roles requiring experience.
- **Verification:** `server/test/phase0.regression.test.ts` (3 tests) & `server/test/matching.test.ts` (2 tests) — **Passed**.

### Finding P0-02: Direct Application Submission Without Review & Approval
- **Files:** `client/src/pages/DiscoverJobsPage.tsx`, `client/src/pages/RecommendationsPage.tsx`, `client/src/pages/JobDetailsPage.tsx`, `client/src/pages/ApplicationsPage.tsx`, `server/src/controllers/applications.controller.ts`, `server/src/services/ApplicationGenerationService.ts`, `server/src/models/Application.ts`
- **Issue:**
  1. Clicking "Apply" on `DiscoverJobsPage`, `RecommendationsPage`, or "Tailor & Apply" on `JobDetailsPage` immediately invoked `POST /api/applications/generate` followed immediately by `POST /api/applications/:id/submit` without displaying the tailored resume, cover letter, or screening answers for user review.
  2. `ApplicationGenerationService` unconditionally set `ApprovedSnapshot.consentGiven = true` at generation time.
  3. `POST /api/applications/:id/submit` executed without checking explicit user approval.
- **Business Impact:** Risk of submitting unreviewed cover letters, wrong screening answers, or unauthorized applications.
- **Fix Implemented:**
  - Built reusable `client/src/components/ApplicationReviewModal.tsx` showing tailored resume preview + ATS score, editable cover letter, editable screening answers, adapter info, and an explicit consent checkbox before enabling **Approve & Submit**.
  - Updated `DiscoverJobsPage`, `RecommendationsPage`, `JobDetailsPage`, and `ApplicationsPage` to open `ApplicationReviewModal` prior to submission.
  - Added `approvedByUser` / `approvedAt` on `Application`, `PATCH /api/applications/:id/package` to save edits and record explicit `ApprovedSnapshot` consent, and enforced approval validation inside `ApplicationsController.submitApplication()` (`400` if unapproved and not `dryRun`).
- **Verification:** `server/test/phase0.regression.test.ts` & `client/test/ui.test.tsx` (`ApplicationReviewModal` SSR test) — **Passed**.

### Finding P0-03: Hardcoded Connector Configured Statuses in Settings Controller
- **Files:** `server/src/controllers/settings.controller.ts`, `server/src/routes/settings.routes.ts`, `server/src/services/JobDiscoveryService.ts`, `client/src/pages/IntegrationsPage.tsx`
- **Issue:**
  1. `SettingsController.getIntegrationsHealth()` hardcoded `configured: true` for 12 connectors regardless of `ConnectorConfiguration` state, `isEnabled`, or sync failures, and left `ConnectorConfiguration` unused.
  2. `smtp` and `whatsapp` reported `connected: true` solely from presence of environment variables without verified connectivity.
  3. `JobDiscoveryService` wrote `lastSyncStatus: 'error'`, which did not match the `ConnectorConfiguration` schema enum `['success', 'partial', 'failed', 'idle']`.
- **Business Impact:** Operators and users saw healthy `"connected"`/`"ready"` badges even when connectors were failing (e.g., 403/rate-limited) or unverified.
- **Fix Implemented:**
  - Replaced hardcoded statuses in `getIntegrationsHealth()` with real aggregation against `ConnectorConfiguration`, `Job`, `EmailAccount`, `WhatsAppAccount`, and submission API key checks (`apiSubmissionConfigured`).
  - Separated `configured` vs `connected` (verified) for SMTP and WhatsApp, and accurately categorized `manual_handoff_only` (`linkedin`), `requires_credentials` (`indeed`, `naukri`), `disabled`, `error`, `degraded`, `unverified`, and `connected`.
  - Fixed `JobDiscoveryService` to persist `'failed'` and `errorMessage` into `ConnectorConfiguration`.
  - Added `POST /api/settings/integrations/check` and wired a live **Test Live Health** control in `IntegrationsPage.tsx`.
- **Verification:** `server/test/phase0.regression.test.ts` — **Passed**.

### Finding P0-04: In-Process Timers in `AutonomousHunterService`
- **Files:** `server/src/services/AutonomousHunterService.ts`, `server/src/models/SchedulerState.ts`, `server/src/services/QueueService.ts`, `workers/src/index.ts`
- **Issue:** `AutonomousHunterService` relied solely on volatile in-memory `setTimeout`/`setInterval` timers and in-memory `stats` / `isCycleInProgress` flags. Multi-instance deployments would run duplicate overlapping cycles, and restarts lost execution telemetry.
- **Business Impact:** Duplicate discovery/application cycles across replicas and lost scheduler state on restart.
- **Fix Implemented:**
  - Created `SchedulerState` MongoDB model storing durable scheduler status, next/last run timestamps, counters, and an atomic distributed lease (`leaseOwner`, `leaseExpiresAt`).
  - Added `QueueService.scheduleRecurringJob()` (BullMQ `upsertJobScheduler` when Redis is active + MongoDB `BackgroundTask` fallback) and `QueueService.removeRecurringJob()`.
  - Updated `workers/src/index.ts` to execute `autonomous-autopilot-cycle` tasks and `AutonomousHunterService.executeAutonomousCycle()` to acquire/release the distributed lease for global cycles.
- **Verification:** `server/test/phase0.regression.test.ts` & `workers/test/worker.test.ts` — **Passed**.

### Finding P0-05: Fixed Company Slugs & Stubbed Career Page Discovery
- **File:** `server/src/services/JobDiscoveryService.ts`
- **Issue:** `discoverAllJobs()` hardcoded only 3 Greenhouse, 2 Lever, 2 Ashby, and 1 Workable company slug, and `fetchPublicCareerPageJobs()` returned `[]`.
- **Business Impact:** Very narrow job inventory and inability to configure new company ATS boards or public career pages without code changes.
- **Fix Implemented:**
  - Replaced fixed minimal slugs with `DEFAULT_COMPANY_BOARDS` (25+ global & India-hiring companies across Greenhouse, Lever, Ashby, Workable) overridden dynamically by `ConnectorConfiguration.settings.boardSlugs`.
  - Implemented `fetchPublicCareerPageJobs()` to parse `schema.org` `JobPosting` JSON-LD from configured public career URLs with SSRF protection blocking private/loopback/metadata IP addresses.
- **Verification:** `server/test/phase0.regression.test.ts` & `server/test/discovery.test.ts` — **Passed**.

### Finding P0-06: Submission Idempotency, Stale Locks, Uncertain Outcomes & Dry-Run Mutation
- **Files:** `server/src/services/ApplicationSubmissionService.ts`, `server/src/models/Application.ts`
- **Issue:**
  1. Stuck `'submitting'` locks (from worker crash) had no stale-lock timeout recovery.
  2. No cross-job duplicate check against `Job.duplicateHash` or `X-Idempotency-Key` tracking.
  3. Re-calling `submitApplication` on a `manual_handoff` record that had `uncertainOutcome: true` could double-submit to an employer.
  4. `dryRun: true` overwrote `application.status` to `'failed'`.
  5. `PlaywrightBrowserAdapter` counted any `2xx` POST response with an empty body (including analytics beacons) as confirmation.
  6. Per-user daily submission limits were only checked in `AutonomousHunterService`, not inside `ApplicationSubmissionService`.
- **Business Impact:** Risk of duplicate submissions, false confirmation receipts, deadlocked submissions, and bypassed daily caps.
- **Fix Implemented:**
  - Added 5-minute stale-lock recovery via `submittingStartedAt`, `submissionIdempotencyKey` tracking, and cross-job `duplicateHash` duplicate prevention.
  - Blocked automated re-submission of `uncertainOutcome` applications unless `forceRetry: true` is explicitly passed.
  - Preserved application status on `dryRun: true`.
  - Restricted POST confirmation detection to same-origin / submission endpoints with explicit confirmation JSON fields, and added `evidenceType` + deterministic `receiptHash` to `submissionResult`.
  - Enforced per-user `dailyApplicationLimit` inside `submitApplication()`.
- **Verification:** `server/test/phase0.regression.test.ts` & `server/test/application.test.ts` — **Passed**.

### Finding P0-07: Tenant Isolation & Ownership Gaps Across Endpoints and Services
- **Files & Issues Found:**
  1. `server/src/controllers/jobs.controller.ts` (`getAutopilotStatus`): Queried `BackgroundTask.find(...)` and `BackgroundTask.countDocuments(...)` **without `userId`**, leaking failed background task errors and payloads across all users.
  2. `server/src/services/EmailNotificationService.ts` (`sendApplicationNotification`): Fallback query `{ $or: [{ emailAddress }, { isPrimary: true }, { isActive: true }] }` lacked `userId` scoping, allowing a user without an email account to send through another tenant's `EmailAccount`.
  3. `server/src/services/RecruiterOutreachService.ts` (`sendOutreachMessage`): Used `RecruiterContact.findById(recruiterId)` without `userId`, allowing cross-tenant recruiter contact access/mutation.
  4. `server/src/services/EmailMonitoringService.ts` (`handleRecruiterReply`): Updated an arbitrary `OutreachMessage` for `userId` without matching `senderEmail` to the `RecruiterContact`.
  5. `server/src/controllers/profile.controller.ts` (`downloadResumeVersion`): Looked up `baseResume` by ID without `userId` scope.
  6. `server/src/controllers/recruiter.controller.ts` (`optOutWebhook`): Unauthenticated endpoint lacked rate limiting and signed token verification support.
- **Business Impact:** Cross-tenant data exposure and credential/resource misuse.
- **Fix Implemented:**
  - Scoped `BackgroundTask` queries in `getAutopilotStatus` by `userId`.
  - Enforced strict `userId` scoping in `EmailNotificationService`, `RecruiterOutreachService`, `EmailMonitoringService`, and `ProfileController`.
  - Added `generateOptOutToken` / `verifyOptOutToken` (JWT-signed) and `authRateLimiter` on `/api/recruiter/opt-out`.
  - Added ObjectId validation (`400` instead of `500`) across `ApplicationsController`, `JobsController`, `ProfileController`, and `errorHandler.ts` (for Multer/CastError/ValidationError).
- **Verification:** `server/test/phase0.regression.test.ts`, `server/test/api.test.ts`, `server/test/security.test.ts` — **Passed**.

### Additional Audit Fixes (AI, Frontend, UX)
- **`server/src/services/AIService.ts`:** Added cross-provider fallback (`gemini` ↔ `openai` when both keys exist) and deterministic test-mode bypass (`NODE_ENV === 'test'` unless `ALLOW_LIVE_AI_IN_TEST === 'true'`), eliminating 15s external timeouts during automated tests.
- **`client/src/pages/AdminPage.tsx`:** Fixed user roster table rendering `u.fullName || u.name` (previously rendered blank because `User` schema uses `fullName`).
- **`client/src/pages/BillingPage.tsx`:** Fixed quota bindings to read `dailyApplicationLimit`, `dailyEmailOutreachLimit`, and `autoApplyThreshold` (previously read mismatched field names).
- **`client/src/App.tsx`:** Replaced non-reactive `useAuthStore.getState()` check in `/onboarding` route with reactive `OnboardingGuard`.

---

## 3. Verification Results (Executed After Final Edits)

- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed (exit code 0)**
- `node ./node_modules/typescript/bin/tsc --noEmit --project client/tsconfig.json`: **Passed (exit code 0)**
- `npm run test:server`: **11 test files passed, 51 tests passed**
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 5 tests passed**
- **Total Automated Tests Passed:** **62 / 62**
