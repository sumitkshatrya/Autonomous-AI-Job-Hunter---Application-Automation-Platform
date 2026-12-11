# Phase 5 – Recruiter Hub, Interview Studio & Career Growth

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 85/85 automated tests passing)

---

## 1. Objectives & Truthfulness Principles

Phase 5 delivers end-to-end interview readiness, market-grounded career growth planning, and compliant recruiter follow-up drafting while preserving existing Gmail OAuth, WhatsApp Business Cloud API, and opt-out workflows.

- **Verified Candidate Facts:** Interview questions and skill-gap diagnostics pull strictly from verified Career Twin facts and real active `Job.skillsRequired` postings.
- **No Auto-Sent Spam:** Follow-up drafts (`email` or `whatsapp`) return with `requiresApproval: true` and preserve unsubscribe/STOP compliance clauses.

---

## 2. Database Models Created

| Model | File | Purpose |
|---|---|---|
| `InterviewSession` | `server/src/models/InterviewSession.ts` | Persists mock interview rounds (`hr`, `technical`, `resume_based`, `system_design`), individual Q&A evaluations (`text` / `voice`), `communicationScore`, `technicalScore`, `overallScore`, strengths, and improvements. |
| `SkillGapReport` | `server/src/models/SkillGapReport.ts` | Records real employer skill frequency analysis (`demandCount`, `demandPercent`, `priority`: `critical`/`recommended`/`nice_to_have`), verified matches, missing skills, and market readiness score. |
| `CareerRoadmap` | `server/src/models/CareerRoadmap.ts` | Stores structured `30_days`, `60_days`, and `90_days` learning milestones, focus skills, deliverables, and targeted portfolio project recommendations. |

---

## 3. Backend Service, Controller & Routes

- **Service:** `CareerStudioService` (`server/src/services/CareerStudioService.ts`)
  - `startInterviewSession` — Generates role-, project-, and skill-grounded interview questions across HR, Technical, Resume-Based, and System Design tracks.
  - `submitAnswer` — Evaluates candidate responses across STAR structure and technical depth metrics, updating overall session scores and actionable outlines.
  - `generateSkillGapAndRoadmap` — Aggregates live `Job.skillsRequired` frequencies for the target role against verified Career Twin skills and generates a 30/60/90-day `CareerRoadmap`.
  - `composeFollowUpDraft` — Generates human-approved 1-to-1 follow-up drafts tied strictly to real owned `RecruiterContact` and `Application` records.
- **Controller & Routes (`server/src/controllers/careerStudio.controller.ts`, `server/src/routes/careerStudio.routes.ts` mounted at `/api/career-studio`):**
  - `GET /api/career-studio/interviews`
  - `POST /api/career-studio/interviews/start`
  - `POST /api/career-studio/interviews/:sessionId/answer`
  - `GET /api/career-studio/growth`
  - `POST /api/career-studio/growth/analyze`
  - `POST /api/career-studio/follow-up-draft`

---

## 4. Frontend Studio & Growth Screens

- **`client/src/components/InterviewStudioPanel.tsx` (mounted in `InterviewTrackerPage.tsx`):** Interactive mock session launcher (Technical, Resume Deep-Dive, HR & Behavioral, System Design), real-time Text + Web Speech API Voice input toggle, per-question communication/technical evaluation cards, and session history.
- **`client/src/pages/CareerGrowthPage.tsx` (route `/career-growth` in `client/src/App.tsx`):** Displays Market Readiness Score, live analyzed job count, verified vs gap skill breakdown cards, and the 30/60/90-day milestone roadmap.

---

## 5. Verification Results

Executed after final Phase 5 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **16 test files passed, 71 tests passed** (including `server/test/phase5.careerStudio.test.ts` — 3 tests verifying Interview Studio start & STAR/metrics scoring, live job demand skill gap & 30/60/90-day roadmap generation, and compliant recruiter follow-up drafting).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 8 tests passed** (including SSR render checks of `InterviewStudioPanel` & `CareerGrowthPage`).
