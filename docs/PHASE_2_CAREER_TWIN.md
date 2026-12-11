# Phase 2 – AI Career Twin & Resume Intelligence

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 73/73 automated tests passing)

---

## 1. Objectives & Anti-Hallucination Guarantees

Phase 2 establishes a persistent, fact-verified AI Career Twin and upgrades Resume Intelligence into a complete ATS analysis, tailoring, version-comparison, and multi-format export suite while preserving existing `Resume`, `ResumeVersion`, and `ResumeIntelligenceService` contracts.

- **User-Verified Central Truth:** Every extracted skill, work history entry, education record, project, certification, preference, notice period, work authorization, and career goal is stored as an editable `CandidateFact`.
- **Zero-Fabrication Guardrail (`guardNoHallucinatedFacts`):** Tailored resume outputs are validated against verified candidate skills and non-rejected `CandidateFact`s. Unverified claims are blocked and logged in `DocumentGenerationHistory.unverifiedClaimsBlocked`.
- **Auditability:** All verifications, inline user edits, and fact rejections create immutable `FactVerification` audit records.

---

## 2. Models Created & Preserved

| Model | File | Purpose |
|---|---|---|
| `CareerMemory` | `server/src/models/CareerMemory.ts` | Persistent AI Career Twin profile per user storing career goals, verified skills, salary expectations (INR / LPA), notice period, work authorization, approved memory notes, verified/pending fact counts, and real submitted application counts. |
| `CandidateFact` | `server/src/models/CandidateFact.ts` | Editable, fact-level units (`skill`, `experience`, `education`, `project`, `certification`, `preference`, `authorization`, `goal`, `contact`) with verification status (`pending`, `verified`, `edited`, `rejected`). |
| `FactVerification` | `server/src/models/FactVerification.ts` | Immutable audit log of user verification actions (`verified`, `edited`, `rejected`, `restored`) with previous/new values and timestamps. |
| `DocumentGenerationHistory` | `server/src/models/DocumentGenerationHistory.ts` | Audit trail for ATS analyses, tailored resume generations, cover letters, PDF exports, and DOCX exports with hallucination-guard status. |
| `CandidateProfile` (Extended) | `server/src/models/CandidateProfile.ts` | Added optional `careerGoals` and `certifications` array (`CandidateProfileOnboardingSchema` updated in `shared/src/schemas/index.ts`). |
| `Resume` & `ResumeVersion` | Preserved | Existing resume extraction, markdown content, PDF/DOCX buffers, and tailored versions preserved seamlessly. |

---

## 3. Services & Controllers

### A. `CareerTwinService` (`server/src/services/CareerTwinService.ts`)
- `syncFromProfileAndResume`: Synchronizes `CandidateProfile` and uploaded `Resume` data into granular `CandidateFact` rows and `CareerMemory` without overwriting facts already edited or rejected by the user.
- `verifyOrEditFact` & `addManualFact`: Applies user decisions, logs `FactVerification`, propagates verified edits back to `CandidateProfile`, and refreshes `CareerMemory`.
- `updateCareerMemory`: Updates career goals, compensation expectations (INR/LPA), notice period, work authorization, and approved memory notes.
- `guardNoHallucinatedFacts`: Validates proposed tailored resume skills/claims against verified `CandidateFact` and profile records.

### B. `ResumeIntelligenceService` Extensions (`server/src/services/ResumeIntelligenceService.ts`)
- `analyzeResumeAgainstJob`: Standalone ATS analyzer computing ATS score (0–100), keyword match %, matched keywords, missing keywords, missing required skills, readability/metrics checks, and actionable suggestions.
- `compareResumeVersions`: Compares two `ResumeVersion` records for ATS score delta, quality score delta, added/removed highlighted skills, and resolved missing keywords.
- Existing `extractTextFromBuffer`, `analyzeResumeText`, `tailorResumeForJob`, `buildPdfBuffer`, `buildDocxBuffer`, and `calculateCompleteness` remain intact.

### C. API Routes (`server/src/routes/profile.routes.ts` & `server/src/controllers/profile.controller.ts`)
All routes are protected by `authenticateJwt` and `enforceTenantIsolation`:
- `GET /api/profile/career-twin`
- `POST /api/profile/career-twin/sync`
- `POST /api/profile/career-twin/memory`
- `POST /api/profile/facts`
- `PATCH /api/profile/facts/:factId`
- `GET /api/profile/resume-versions`
- `GET /api/profile/resume-versions/compare`
- `GET /api/profile/resume-versions/:id/export` (and `/download`) — logs `DocumentGenerationHistory` and streams PDF/DOCX buffers
- `POST /api/profile/resume-studio/analyze`
- `POST /api/profile/resume-studio/tailor`
- `GET /api/profile/documents/history`

---

## 4. Frontend Components

- `client/src/components/CareerTwinPanel.tsx` (mounted in `ProfilePage.tsx`): Displays Verified/Pending Fact counters, editable Career Goals, Notice Period, Min Expected CTC (LPA), Work Authorization, manual verified fact/certification creation, inline Verify/Edit/Reject fact controls, and the verification audit trail.
- `client/src/components/ResumeStudioPanel.tsx` (mounted in `MyResumePage.tsx`): Provides interactive ATS & Missing Skill analysis, fact-grounded resume tailoring with hallucination-guard indicator, Resume Version selector with side-by-side comparison diff, PDF/DOCX export downloads, and Document Generation History.

---

## 5. Verification Results

Executed after final Phase 2 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **13 test files passed, 60 tests passed** (including `server/test/phase2.careerTwin.test.ts` — 4 tests verifying ATS analysis, side-by-side version comparison, hallucination guard blocking unverified skills, API endpoints, and cross-user fact edit isolation).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 7 tests passed** (including SSR render verification of `CareerTwinPanel` and `ResumeStudioPanel`).
