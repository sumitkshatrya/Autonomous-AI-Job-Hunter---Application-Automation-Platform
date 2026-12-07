# Phase 4 – Autonomous AI Career Agents

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 81/81 automated tests passing)

---

## 1. Governed Multi-Agent Architecture

Phase 4 extends `AgentOrchestratorService` into a governed 11-agent AI orchestration platform where every agent has explicit responsibilities, Zod-validated input and output contracts, permission checks, enforced execution timeouts, bounded retry policies, daily cost/credit caps, persistent execution state, audit logging, and human approval controls for sensitive actions.

---

## 2. The 11 Specialized Agents

| # | `agentType` | `agentName` | Key Controls |
|---|---|---|---|
| 1 | `career_profile` | `CareerProfileAgent` | Synchronizes verified Career Twin facts & completeness (`maxRetries: 1`, `maxCostCredits: 2`). |
| 2 | `job_research` | `JobResearchAgent` | Discovers approved ATS & career-page jobs (`timeoutMs: 45000`, `maxCostCredits: 3`). |
| 3 | `job_verification` | `JobVerificationAgent` | Revalidates active listings & flags expired URLs (`timeoutMs: 30000`, `maxCostCredits: 2`). |
| 4 | `job_matching` | `JobMatchingAgent` | Runs 9-criteria India-first job compatibility & explanations (`maxCostCredits: 4`). |
| 5 | `resume_intelligence` | `ResumeIntelligenceAgent` | Computes ATS keyword coverage & missing-skill gap diagnostics (`maxCostCredits: 5`). |
| 6 | `application_generation` | `ApplicationGenerationAgent` | Prepares tailored cover letter, screening answers, and factual snapshot (`maxCostCredits: 6`). |
| 7 | `application_submission` | `ApplicationSubmissionAgent` | **Human approval gate (`requiresHumanApproval: true`)**, `maxRetries: 0` (no blind submission retries), `maxCostCredits: 5`. |
| 8 | `recruiter_outreach` | `RecruiterOutreachAgent` | **Human approval gate (`requiresHumanApproval: true`)**, drafts 1-to-1 compliant email with opt-out clause (`maxCostCredits: 4`). |
| 9 | `email_intelligence` | `EmailIntelligenceAgent` | Scans authorized inbox threads for interview invitations and assessments (`maxCostCredits: 3`). |
| 10 | `interview_preparation` | `InterviewPreparationAgent` | Generates grounded Technical / Project / HR preparation prompts (`maxCostCredits: 5`). |
| 11 | `career_analytics` | `CareerAnalyticsAgent` | Aggregates real submission funnel stats & interview conversions (`maxCostCredits: 1`). |

---

## 3. Governance, State & APIs

- **Persistent Execution State (`server/src/models/AgentExecutionState.ts`):** Stores `pending`, `running`, `awaiting_approval`, `completed`, `failed`, and `timed_out` states, verified inputs/outputs, `permissionsChecked`, `attemptsMade`, `costCreditsUsed`, `durationMs`, and `approvedByUserId`.
- **Daily AI Credit Budget Guard:** Sums daily `costCreditsUsed` per user against `DAILY_CREDIT_BUDGET` (100 credits) and rejects over-budget requests (`429`).
- **Timeout & Retry Wrapper (`runWithTimeout`):** Enforces per-agent timeout promises and marks exceeded runs as `timed_out` with audit logging (`AuditLog`).
- **API Endpoints (`server/src/routes/agents.routes.ts`, `server/src/controllers/agents.controller.ts`):**
  - `GET /api/agents/registry`
  - `GET /api/agents/executions`
  - `POST /api/agents/execute`
  - `POST /api/agents/executions/:executionId/approve`

---

## 4. Verification Results

Executed after final Phase 4 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **15 test files passed, 68 tests passed** (including `server/test/phase4.agents.test.ts` — 3 tests verifying all 11 registered agent contracts, RBAC permissions (`403`), daily AI cost cap (`429`), human-approval pause (`202` `awaiting_approval`), and governed `career_analytics` completion).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 7 tests passed**
