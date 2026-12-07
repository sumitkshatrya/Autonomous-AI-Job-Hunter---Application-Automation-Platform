# Phase 1 – India-First Job Intelligence Engine

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 68/68 automated tests passing)

---

## 1. Objectives & Compliance Guardrails

Phase 1 transforms job discovery and matching into an India-first, transparent, and verified career intelligence pipeline serving freshers, graduates, internship seekers, and 0–3 years experienced software/AI/MERN/Full-Stack engineers across India and global remote roles.

- **Authorized & Verified Sources Only:** Prioritizes official ATS boards and public feeds (`greenhouse`, `lever`, `ashby`, `workable`, `remotive`, `public_career_page` via JSON-LD). No unauthorized scraping of restricted websites (LinkedIn, Indeed, Naukri) and no fabricated job listings or fake connector statuses.
- **INR / LPA Compensation Normalization:** Normalizes annual CTC, LPA ("Lakhs Per Annum"), monthly stipends/salaries, and USD salaries into canonical `salaryAnnualInrMin`, `salaryAnnualInrMax`, `salaryLpaMin`, and `salaryLpaMax`.
- **Transparent 9-Criteria Matching:** Every match score includes structured breakdowns and plain-language explanations across skills, experience, job title, seniority, location, work mode, employment type, salary compatibility, and mandatory eligibility.

---

## 2. Database Models Created & Extended

| Model | File | Purpose |
|---|---|---|
| `JobSourceHealth` | `server/src/models/JobSourceHealth.ts` | Tracks real ingestion latency, success/failure counts, jobs discovered/updated/expired, and health status per source (`greenhouse`, `lever`, `ashby`, `workable`, `remotive`, `public_career_page`). |
| `Company` | `server/src/models/Company.ts` | Verified employer registry with normalized slugs, India-tech hub metadata, ATS provider (`greenhouse`, `lever`, etc.), verified career page URLs, and employer verification flags. |
| `JobVerification` | `server/src/models/JobVerification.ts` | Audit record for job URL reachability, expiry checks (`active`, `expired`, `unreachable`, `flagged`), ATS source legitimacy, and HTTP status metadata. |
| `JobSearchPreference` | `server/src/models/JobSearchPreference.ts` | Persistent per-user India-first search presets (target titles, skills, preferred Indian/remote locations, work modes, employment types, max experience, minimum INR CTC / LPA, fresher-only flag, verified-only toggle). |
| `Job` (Extended) | `server/src/models/Job.ts` | Added `salaryAnnualInrMin`, `salaryAnnualInrMax`, `salaryLpaMin`, `salaryLpaMax`, `minExperienceYears`, `maxExperienceYears`, `isFresherFriendly`, `employerVerified`, `companyId`, and India-first compound indexes. |

---

## 3. Core Service Enhancements

### A. `JobDiscoveryService` (`server/src/services/JobDiscoveryService.ts`)
- **Indian Hub & Remote Normalization (`normalizeCountry`):** Maps Indian cities/states (`Bengaluru`, `Bangalore`, `Hyderabad`, `Pune`, `Chennai`, `Gurugram`, `Noida`, `Mumbai`, `Delhi NCR`, `India`, `Remote - India`) cleanly for location filtering.
- **INR / LPA Compensation Parser (`normalizeCompensation`):** Parses LPA ranges (`8-14 LPA`, `12 LPA`), `₹` annual/monthly figures (`₹35,000/month` -> `₹4.2 LPA`), and USD compensation (converted to estimated INR for uniform filtering while preserving original currency).
- **Experience & Fresher Extraction (`extractExperienceMetadata`):** Extracts `minExperienceYears`, `maxExperienceYears`, and `isFresherFriendly` from titles, seniority levels, and descriptions (`0-2 years`, `fresher`, `intern`, `new grad`, `entry level`).
- **Employer Registry & Health Instrumentation (`syncCompanyDirectory`):** Synchronizes verified ATS company entries and records real execution telemetry into `JobSourceHealth` and `JobVerification`.

### B. `JobMatchingService` (`server/src/services/JobMatchingService.ts`)
Evaluates and explains all 9 required dimensions in `IMatchBreakdown` (`shared/src/types/index.ts`):
1. **Skills** (`skillScore`)
2. **Experience** (`experienceScore`)
3. **Job Title** (`titleScore`)
4. **Seniority** (`seniorityScore`)
5. **Location** (`locationScore`)
6. **Work Mode** (`workModeCompatible`)
7. **Employment Type** (`employmentTypeCompatible`)
8. **Salary Expectations** (`salaryCompatible` with INR/LPA cross-currency normalization)
9. **Mandatory Eligibility** (`mandatoryRequirementsMet`, `disqualificationReasons`, `allowedWorkplaceTypes`)

---

## 4. API & Frontend Updates

### Backend Routes (`server/src/routes/jobs.routes.ts` & `server/src/controllers/jobs.controller.ts`)
- `GET /api/jobs` — Extended with India-first filters validated via `JobQuerySchema`: `skills`, `location`, `fresherOnly`, `maxExperienceYears`, `minSalaryInr`, `minLpa`, `indiaFirst`, and `employerVerifiedOnly`.
- `GET /api/jobs/sources/health` — Returns live `JobSourceHealth` telemetry records.
- `GET /api/jobs/companies` — Lists verified `Company` directory records.
- `GET /api/jobs/preferences` & `POST /api/jobs/preferences` — Reads and persists user-scoped `JobSearchPreference` settings.

### Frontend (`client/src/pages/DiscoverJobsPage.tsx`)
- Added **India & Remote** filter mode, **Fresher & 0–1 YOE** toggle, **Min CTC (LPA)** selector, **Location** filter input, **Verified ATS Only** filter, and **Save Preference** action.
- Displays INR / LPA salary formatting alongside original compensation, **Verified ATS** badges, and **Fresher Friendly** badges.
- Preserves the Phase 0 **Review & Approve** workflow on job application actions (`ApplicationReviewModal`).

---

## 5. Verification Results

Executed after final Phase 1 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **12 test files passed, 56 tests passed** (including `server/test/phase1.intelligence.test.ts` — 5 tests covering LPA/INR normalization, Indian city normalization, source health telemetry, verified company directory, 9-criteria matching & salary disqualification, and India-first controller/preference persistence).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 6 tests passed** (including SSR render verification of `DiscoverJobsPage` India-first controls).
