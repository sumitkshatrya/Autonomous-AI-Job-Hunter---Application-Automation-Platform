# Phase 3 – Application Automation Engine & Manifest V3 Chrome Extension

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 78/78 automated tests passing)

---

## 1. Objectives & Compliance Guarantees

Phase 3 upgrades the application submission lifecycle with strict eligibility, live job-availability checks, per-domain rate limits, retry classification, manual handoff queueing, preserved `ApprovedSnapshot` consent records, and a compliant Manifest V3 Chrome Extension starting with permitted Greenhouse and Lever workflows.

- **Zero Circumvention:** Never bypasses CAPTCHA, MFA, OTP, anti-bot challenges, or access controls.
- **User-Controlled Extension Submission:** The Manifest V3 Chrome Extension fills verified candidate fields and attaches tailored PDF resumes for preview, never clicking final Submit silently.
- **Provider Terms Compliance:** Initial ATS support focuses on permitted Greenhouse (`boards.greenhouse.io`, `job-boards.greenhouse.io`) and Lever (`jobs.lever.co`) forms; LinkedIn, Indeed, and Naukri remain strictly subject to provider authorization and terms.

---

## 2. Backend Engine Improvements

### A. `ApplicationSubmissionService` (`server/src/services/ApplicationSubmissionService.ts`)
- **Eligibility Validation (`validateEligibility`):** Checks verified candidate identity/email, listing expiry, skill overlap warnings, and experience-gap advisories prior to submission.
- **Job Availability Revalidation (`revalidateJobAvailability`):** Verifies external job URLs via timeout-bounded `HEAD` checks before launching adapters; marks HTTP 404/410 jobs as `isExpired: true` and writes `JobVerification` telemetry.
- **Per-Domain Hourly Rate Limits (`checkDomainRateLimit`):** Enforces up to 10 submissions/hour per ATS hostname (bypassing local mock harnesses on `localhost` / `127.0.0.1`), routing throttled items cleanly to `manual_handoff` instead of triggering ATS rate bans.
- **Retry Policy Classification (`classifyRetryPolicy`):** Distinguishes transient HTTP `>= 500` / `429` network errors (capped at 3 attempts with exponential backoff) from terminal failures or CAPTCHA/uncertain outcomes routed to manual handoff.
- **Preserved Safety Guards:** Retains atomic submission locks, 5-minute stale-lock recovery, idempotency keys, cross-job `duplicateHash` duplicate prevention, `uncertainOutcome` re-submit protection, SHA-256 `receiptHash` verification, and per-user daily limits.

### B. `ApplicationsController` & Routes (`server/src/controllers/applications.controller.ts`, `server/src/routes/applications.routes.ts`)
- `GET /api/applications/handoff-queue` — Lists user applications waiting in `manual_handoff` or flagged `uncertainOutcome`.
- `POST /api/applications/:id/eligibility-check` — Returns combined `eligibility`, `availability`, `domainRate`, `ApprovedSnapshot` consent presence (`consentGiven`), and preview package (`coverLetter`, `answers`, `tailoredResumeId`, `submissionMethod`).
- `GET /api/applications/extension/autofill-profile` — Returns verified Career Twin & Candidate Profile fields + latest tailored `ResumeVersion` ID for authenticated Chrome Extension autofill.
- `POST /api/applications/extension/sync` — Records user-confirmed extension submissions (`submittedByUser: true`), computes `receiptHash`, logs an `EXTENSION_SUBMISSION_SYNCED` `AuditLog`, and updates matching `Application` state cleanly.

---

## 3. Chrome Extension (Manifest V3) — `extension/`

| File | Role |
|---|---|
| `extension/manifest.json` | Manifest V3 declaration with `storage`, `activeTab`, `scripting`, and restricted Greenhouse/Lever + backend API host permissions. |
| `extension/background.js` | Service worker handling JWT login (`/api/auth/login`), verified autofill fetch (`/api/applications/extension/autofill-profile`), PDF resume byte download (`/api/profile/resume-versions/:id/export`), and submission sync (`/api/applications/extension/sync`). |
| `extension/content.js` | ATS form detector (Greenhouse/Lever), CAPTCHA/OTP blocker check (never bypassed), field mapper (contact details, cover summary, matching screening question labels), `DataTransfer` PDF attachment, and preview-only behavior. |
| `extension/popup.html` & `extension/popup.js` | Candidate authentication UI, live active-tab ATS inspector, "Autofill & Preview Form" trigger, and manual submission confirmation sync. |
| `extension/README.md` | Developer-mode load guide and compliance documentation. |

---

## 4. Verification Results

Executed after final Phase 3 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **14 test files passed, 65 tests passed** (including `server/test/phase3.automation.test.ts` — 5 tests covering eligibility validation, expired job abortion, per-domain rate limits, retry classification, API endpoints including `ApprovedSnapshot.consentGiven` & `extension/sync`, and Manifest V3 validation).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 7 tests passed**
