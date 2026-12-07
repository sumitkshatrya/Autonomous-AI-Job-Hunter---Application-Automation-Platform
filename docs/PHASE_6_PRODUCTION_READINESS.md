# Phase 6 – Billing, Security Hardening & Production Readiness

**Branch:** `feature/autoapply-ai-v2`  
**Status:** Implemented & Verified (`npm run build`, client `tsc --noEmit`, 89/89 automated tests passing)

---

## 1. India INR Billing, Credits & Razorpay Architecture

- **Tiered Plans (`shared/src/types/index.ts`, `server/src/models/Subscription.ts`, `server/src/services/BillingService.ts`):**
  - `free` (**₹0/mo**): 5 reviewed applications/day, 20 AI credits/day, India-first job discovery, Resume Studio PDF/DOCX export.
  - `starter` (**₹499/mo**): 20 applications/day, 100 AI credits/day, MV3 Chrome Extension autofill, Interview Studio & 30/60/90-day Roadmaps.
  - `pro` (**₹1,499/mo**): 50 applications/day, 400 AI credits/day, Gmail OAuth reply intelligence & WhatsApp alerts.
  - `premium` (**₹3,999/mo**): 150 applications/day, 1,500 AI credits/day, unlimited resume tailoring & priority worker quotas.
- **Honest Gateway Status & Cryptographic Webhook Security:**
  - `/api/billing/plans` & `/api/billing/summary` surface exact live usage counts and `razorpay.configured` state from `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`.
  - `/api/billing/checkout` refuses to fake paid upgrades when keys are unconfigured.
  - `/api/billing/webhook/razorpay` validates `x-razorpay-signature` via timing-safe HMAC-SHA256 verification (`crypto.timingSafeEqual`).
- **Frontend UI (`client/src/pages/BillingPage.tsx`):** Updated to display live daily application & AI credit balances, Razorpay readiness status badge, and all 4 INR plans.

---

## 2. OWASP Hardening, Data Portability & Self-Erasure

- **NoSQL Injection & Prototype Pollution Defense (`server/src/middleware/sanitize.ts`, wired in `server/src/app.ts`):** Recursively strips `$`-prefixed MongoDB operator keys (`$gt`, `$ne`, `$where`) and `__proto__`/`constructor`/`prototype` keys across `req.body`, `req.query`, and `req.params`.
- **Portable Data Export (`GET /api/profile/export` in `server/src/controllers/profile.controller.ts`):** Downloads full user JSON archive (excluding `passwordHash`) across Profile, Career Twin facts, Resumes/Versions, Applications, Interview Sessions, Skill Gap Reports, and Roadmaps.
- **Self-Service Account Deletion (`DELETE /api/profile/account`):** Requires explicit `confirmPassword` verification against bcrypt hash before permanently erasing all user-scoped records across 21 MongoDB collections and logging an anonymized compliance `AuditLog`.

---

## 3. Caching & Simulated Concurrency/Load Benchmark

- **TTL Memory Cache (`server/src/utils/cache.ts`):** Caches static/slow-moving catalog payloads (`/api/billing/plans`) without risking stale cross-tenant data.
- **Measured `JobMatchingService.evaluateMatch` Benchmark (`server/test/phase6.production.test.ts`):**
  - **100 evaluations:** `27.31 ms`
  - **500 evaluations:** `15.51 ms`
  - **1,000 evaluations:** `23.67 ms`
  - **10,000 evaluations:** `213.90 ms`
  All 4 concurrency/batch load tiers completed well under 250 ms CPU time with accurate scoring (`> 70` match score verified).

---

## 4. Verification Results

Executed after final Phase 6 edits (`NODE_ENV=test`):
- `npm run build` (`shared`, `server`, `workers`, `client`): **Passed** (exit 0)
- `tsc --noEmit --project client/tsconfig.json`: **Passed** (exit 0)
- `npm run test:server`: **17 test files passed, 75 tests passed** (including `server/test/phase6.production.test.ts` — 4 tests verifying NoSQL/prototype sanitization, 4 INR billing tiers + Razorpay HMAC signature verification, GDPR/DPDP export & password-verified erasure, and the 100/500/1k/10k benchmark).
- `npm run test:workers`: **1 test file passed, 6 tests passed**
- `npm run test:client`: **1 test file passed, 8 tests passed**
