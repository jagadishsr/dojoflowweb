# DojoFLOW Web Portal — Final Read-Only Integration Verification

**Date:** 2026-11-26  
**Scope:** Final, strictly read-only integration verification of the DojoFLOW Web Portal against the deployed HTTPS Management API.  
**Configured Production API URL:** `https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi` (`src/config/env.ts`, `.env.example`)  
**Target Firebase Project ID:** `gen-lang-client-0221706828` (`src/config/env.ts`)

---

## Executive Summary & Safety Confirmation

- **No source files were modified.**
- **No deployments, Firebase configuration changes, security rule changes, or Cloud Functions changes were performed.**
- **Zero `POST`, `PATCH`, `PUT`, `DELETE`, or media upload requests were executed.** All live network probes were strictly read-only `GET` and CORS `OPTIONS` requests.
- **No personal student or parent information was accessed or included in this report.**
- **No test is marked `PASS` unless it was actually executed.** Because the workspace contains only `.env.example` (no `.env` with the 5 `VITE_FIREBASE_*` public Web App keys) and no interactive Google Sign-In Firebase ID token is available in this headless environment, authenticated live `GET` tests against production records are accurately marked **`NOT VERIFIED`**.

| Verification Section | Executed & Passed | Failed | Not Verified |
| --- | ---: | ---: | ---: |
| **A. Offline Verification** | 16 | 0 | 0 |
| **B. Live Read-Only API Verification** | 6 | 1 | 12 |
| **C. Write Workflows (Prohibited in Read-Only Audit)** | 0 | 0 | 14 |

---

## A. Offline Verification

All tests below were actually executed locally via `tsc --noEmit` (`npm run lint`), `vite build` (`npm run build`), `npx tsx` automated integration tests, static code scans, and a read-only `GET http://127.0.0.1:3000/` check against the local dev server.

### 1. Build, Type Safety & Static Architecture Guards

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-01 | TypeScript compilation (`tsc --noEmit`) | **PASS** | Ran `npm run lint` (`tsc --noEmit`) across entire codebase. | `tsconfig.json`, `src/**/*` | None (0 errors). | No |
| A-02 | Production bundle build (`vite build`) | **PASS** | Ran full production Vite build via `compile_applet`. | `vite.config.ts`, `src/**/*` | None. | No |
| A-03 | Zero direct Firestore / Firebase Storage imports | **PASS** | Scanned all `.ts`/`.tsx` files in `src/` for `firebase/firestore` and `firebase/storage`. | `src/**/*` | None (0 matches). | No |
| A-04 | Zero unauthenticated direct media `<img>` tags & zero hard-delete UI wiring | **PASS** | Scanned `src/` for `<img` pointing to `firebasestorage` or `/v1/organizations`, and scanned `src/components/` for hard-delete calls (`deleteDojo`, `deleteStudent`, `deleteSchedule`, `deleteAnnouncement`, `deleteTournament`). | `src/components/**/*`, `src/components/ui/AuthenticatedApiImage.tsx` | None (0 matches). | No |

### 2. Authentication, Token Handling & Role Restrictions (Offline)

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-05 | Runtime config & Firebase project ID lock | **PASS** | Executed `getDojoFlowConfig` and `canActivateApiMode` with default empty env, mismatched `VITE_FIREBASE_PROJECT_ID`, invalid HTTP URL, and valid 5-key config. Confirmed default mode is `demo`, default API URL matches `https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi`, App Check enforcement defaults to `false`, and mismatched project ID blocks live mode. | `src/config/env.ts`, `src/services/dojoFlowApi.ts` | None. | No |
| A-06 | Single forced ID token refresh retry on HTTP 401 & `onSessionExpired` | **PASS** | Executed `DojoFlowHttpClient.get('/v1/session')` against mocked HTTP responses: confirmed first 401 `UNAUTHENTICATED` triggers exactly one `getIdToken({ forceRefresh: true })` retry and succeeds on fresh token; confirmed persistent 401 stops after 2 total attempts and invokes `onSessionExpired`. | `src/services/httpClient.ts`, `src/services/firebaseClient.ts` | None. | No |
| A-07 | Unauthorised role 403 handling & CORS error discrimination | **PASS** | Executed `DojoFlowHttpClient.get('/v1/session')` with HTTP 403 `ACCESS_DENIED` (`"Role sensei is not authorised"`): confirmed zero automatic retries and `isCorsOriginDeniedError(err) === false` (routes to `LoginScreen` `access_denied` gate). Confirmed HTTP 403 `ACCESS_DENIED` (`"Origin is not allowed."`) evaluates `isCorsOriginDeniedError(err) === true` (routes to CORS diagnostic `ErrorState`, not user-permission denial). | `src/services/httpClient.ts`, `src/components/ui/StateViews.tsx`, `src/App.tsx`, `src/components/auth/LoginScreen.tsx` | None. | No |
| A-08 | Workspace environment readiness check | **PASS** (Diagnostic) | Inspected workspace `.env*` files and process `VITE_*` variables (without exposing secret values). Confirmed only `.env.example` exists; all 5 `VITE_FIREBASE_*` keys are unset in this workspace, so app boots safely in `demo` mode (`isLiveModeReady: false`). | `.env.example`, `src/config/env.ts` | Missing `.env` Firebase Web App config prevents live Google Sign-In in this environment. | **Yes (for live deployment/QA)** — target deployment must supply the 5 `VITE_FIREBASE_*` values and `VITE_DOJOFLOW_DATA_MODE=api`. |

### 3. Management API Contracts & DTO Mappers (Offline)

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-09 | Frontend DTO-to-ViewModel mapping compatibility | **PASS** | Executed all 13 mapper functions with backend-contract DTOs (including Firestore `{ _seconds, _nanoseconds }` timestamps and relative `/v1/organizations/:orgId/media/...` paths): `mapSessionToAdminProfile`, `mapOrganizationDtoToViewModel`, `mapDojoDtoToViewModel`, `mapStudentDtoToViewModel`, `mapInstructorDtoToViewModel`, `mapScheduleDtoToViewModel`, `parseScheduleEntriesJson`, `mapAttendanceSessionsToDailyPoints`, `mapPaymentDtoToViewModel`, `mapBeltPromotionDtoToViewModel`, `mapTournamentDtoToViewModel`, `mapAnnouncementDtoToViewModel`, and `mapDashboardDtosToSnapshot`. | `src/mappers/dojoFlowMappers.ts`, `src/types/api.ts` | None. | No |
| A-10 | Client validation alignment & unsupported AUD currency guard | **PASS** | Executed max-length validators (`organisationDescription: 500`, `tournamentTitle: 150`, `tournamentDescription: 500`, `noticeTitle: 150`, `entriesJson: 5000`), optional email validator (blank valid, malformed rejected), and `validateOrganisationCurrencyChange` (rejects `AUD`, preserves unchanged legacy `AUD`). Confirmed `httpsApiServiceProvider.updateOrganisation` rejects `currency: 'AUD'` client-side with `422 VALIDATION_ERROR` without issuing any network call. | `src/utils/validation.ts`, `src/services/httpsApiServiceProvider.ts` | None. | No |

### 4. Pagination & Exhaustive Lookup Logic (Offline)

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-11 | Exhaustive cursor pagination across >100 attendance sessions & >50 schedules | **PASS** | Executed `fetchAllAttendanceSessions` (250 items across 3 pages at `limit: 100`), `findMatchingAttendanceSession` matching record #240 across `DD-MM-YYYY` vs `YYYY-MM-DD`, `fetchAllSchedules` (>50 items), and `fetchAllDojos` across multiple `nextCursor` pages. | `src/utils/attendanceLookup.ts`, `src/services/dojoPagination.ts`, `src/services/httpsApiServiceProvider.ts` | None. | No |
| A-12 | Incomplete pagination safe warning & duplicate-write prevention | **PASS** | Executed `fetchAllAttendanceSessions` with repeating `nextCursor` cycle and `fetchAllSchedules` hitting `maxPages` ceiling: both returned `complete: false`. Verified `SessionAttendanceDrawer.tsx` sets `ATTENDANCE_LOOKUP_INCOMPLETE` and disables Save when `sessionsLookupComplete === false`, and displays a non-silent warning banner when `schedulesIncomplete === true`. | `src/utils/attendanceLookup.ts`, `src/components/modules/SessionAttendanceDrawer.tsx`, `src/components/modules/ModuleScreen.tsx` | **Observation (non-blocking):** `httpsApiServiceProvider.getAllStudentsInScope` (`src/services/httpsApiServiceProvider.ts:1551–1599`) still caps at `maxRecords = 500` / 20 pages without returning a `complete` boolean (affects dojos with >500 active students in attendance/payment pickers). | No (unless a single dojo exceeds 500 active students). |

### 5. Media Proxy Path Safety (Offline)

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-13 | Authenticated media proxy path allowlisting & scheme/traversal blocking | **PASS** | Executed `resolveApiMediaUrl` (blocks `javascript:` and `data:` URIs; resolves `/v1/...` against API base URL) and `httpsApiServiceProvider.fetchMediaBlob` (rejects direct `firebasestorage.googleapis.com` URLs and `..` path traversal with zero `fetch` calls; fetches valid `/v1/organizations/:orgId/media/:kind/:resourceId` binary via Bearer-authenticated `DojoFlowHttpClient.getBinary`; propagates HTTP 401 errors). | `src/config/env.ts`, `src/services/httpsApiServiceProvider.ts`, `src/components/ui/AuthenticatedApiImage.tsx` | None. | No |

### 6. Application Behaviour, Demo Mode Isolation & Blocked Capabilities (Offline)

| ID | Test | Status | What Was Actually Tested | Source File(s) | Error Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| A-14 | Demo Mode isolation & read-only enforcement across all 12 read methods | **PASS** | Executed `createDemoServiceProvider()` across all 12 read methods (`getSessionContext`, `getOrganisation`, `getDojos`, `getDashboardSnapshot`, `getStudents`, `getInstructors`, `getSchedules`, `getAttendance`, `getFeeLedger`, `getGrading`, `getTournaments`, `getAnnouncements`) and asserted all 15 write/media methods are `undefined`. Confirmed `createDojoFlowService` isolates `demo` vs `api` providers without silent fallback. | `src/services/demoServiceProvider.ts`, `src/services/dojoFlowApi.ts`, `src/App.tsx` | None. | No |
| A-15 | Local SPA dev server bootstrap (`GET http://127.0.0.1:3000/`) | **PASS** | Issued read-only `GET http://127.0.0.1:3000/`. Received HTTP `200`, valid HTML root (`id="root"`), and expected `<title>` (`DojoFLOW Web — Martial Arts Dojo Administration`). | `index.html`, `src/App.tsx`, `src/components/dashboard/DashboardView.tsx`, `src/components/modules/ModuleScreen.tsx` | **Minor copy observation (non-blocking):** `ModuleScreen.tsx:626` success toast on student reactivation still reads `"Leaving history remains preserved unless cleared in Edit."`, whereas `StudentArchiveDialog.tsx` was updated to remove that claim. | No |
| A-16 | Blocked workflow clarity (Bulk Student Import, Belt Promotions, Instructor Account Management) | **PASS** | Verified `ModuleScreen.tsx` renders explicit read-only / backend-pending informational banners with zero nonfunctional action buttons for: (1) **Bulk Student Import** (`students`, lines 1105–1114), (2) **Instructor Account Management** (`instructors`, lines 1352–1362), and (3) **Belt Promotions** (`grading`, lines 1917–1929), while keeping existing read-only data tables intact. | `src/components/modules/ModuleScreen.tsx` | None. | No (expected pending backend dependencies). |

---

## B. Live Read-Only API Verification

All live probes targeted the configured production base URL:
`https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi`  
Only `GET` and CORS `OPTIONS` requests were issued.

### 1. Live Reachability, Unauthenticated Rejection & CORS Probes (Executed)

| ID | Test | Status | What Was Actually Tested | Endpoint / Source | Error / Response Details | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| B-01 | Production API reachability & unauthenticated `GET /v1/session` rejection | **PASS** | Executed unauthenticated `GET /v1/session`. | `GET /v1/session` (`src/services/httpsApiServiceProvider.ts`) | HTTP `401`, `content-type: application/json; charset=utf-8`, body: `{"error":{"code":"UNAUTHENTICATED","message":"Firebase ID token required.","requestId":"e8bb54cf-..."}}` — matches `ApiErrorResponse` contract. | No |
| B-02 | Invalid Bearer token rejection on `GET /v1/session` | **PASS** | Executed `GET /v1/session` with `Authorization: Bearer invalid.jwt.probe`. | `GET /v1/session` | HTTP `401`, body: `{"error":{"code":"UNAUTHENTICATED","message":"Firebase ID token is invalid or revoked.","requestId":"bed9a9b7-..."}}`. | No |
| B-03 | Unauthenticated rejection across all org-scoped GET endpoints | **PASS** | Executed unauthenticated `GET` against 13 endpoints: `/v1/organizations`, `/v1/organizations/probe-org`, `/dashboard`, `/dojos`, `/students`, `/instructors`, `/schedules`, `/attendance`, `/payments`, `/grading`, `/tournaments`, `/announcements`, and `/reports/students`. | `GET /v1/organizations*` | Every endpoint returned HTTP `401` with exact JSON envelope `{"error":{"code":"UNAUTHENTICATED","message":"Firebase ID token required.","requestId":"..."}}`. | No |
| B-04 | Unauthorised media GET rejection (no token & invalid token) | **PASS** | Executed `GET /v1/organizations/probe-org/media/organizationLogo/probe-org` (no token and invalid Bearer token) and `GET /v1/organizations/probe-org/media/studentProfile/probe-student` (no token). | `GET /v1/organizations/:orgId/media/:kind/:resourceId` | All returned HTTP `401` `UNAUTHENTICATED` (`"Firebase ID token required."` / `"Firebase ID token is invalid or revoked."`). No media bytes leaked. | No |
| B-05 | CORS preflight (`OPTIONS`) for Development App URL & unauthorised origins | **PASS** | Executed `OPTIONS /v1/session` and `OPTIONS /v1/organizations/probe-org/media/organizationLogo/probe-org` with `Origin: https://ais-dev-wrjb7ksk4ypqcdhvex6k2p-1073959350507.asia-southeast1.run.app`, and `OPTIONS /v1/session` with `Origin: https://unauthorized.example.com`. | `OPTIONS /v1/session`, `OPTIONS /v1/organizations/:orgId/media/...` | Dev URL returned HTTP `204` with `Access-Control-Allow-Origin` echoed, `Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS`, `Access-Control-Allow-Headers: Authorization, Content-Type, Idempotency-Key, X-Firebase-AppCheck`. Unauthorised origin returned HTTP `403` `ACCESS_DENIED` (`"Origin is not allowed."`). | No |
| B-06 | CORS preflight (`OPTIONS`) for Shared App URL (`ais-pre-*`) & `http://localhost:3000` | **FAIL** | Executed `OPTIONS /v1/session` with `Origin: https://ais-pre-wrjb7ksk4ypqcdhvex6k2p-1073959350507.asia-southeast1.run.app` and `Origin: http://localhost:3000`. | `OPTIONS /v1/session` (Backend `DOJOFLOW_ALLOWED_ORIGINS` config) | Both returned HTTP `403`, `Access-Control-Allow-Origin: null`, body: `{"error":{"code":"ACCESS_DENIED","message":"Origin is not allowed.","requestId":"d6398543-..."}}`. | **Yes** — if releasing on the Shared App URL (`ais-pre-*`) or a custom production web domain, that origin MUST be added to backend `DOJOFLOW_ALLOWED_ORIGINS` (and Firebase Auth Authorized Domains). |

### 2. Live Authenticated Read-Only Verification (Not Executed — Requires Interactive Firebase ID Token)

Because no interactive Google Sign-In browser session or live Firebase ID token for a Founder, Top Sensei, or non-admin role exists in this headless verification environment (and `.env` has no `VITE_FIREBASE_*` keys configured), the following live authenticated checks were **NOT executed** and are reported honestly as **`NOT VERIFIED`**.

| ID | Test | Status | What Could Not Be Tested | Relevant Endpoint / Source | Reason | Blocks Release? |
| --- | --- | --- | --- | --- | --- | --- |
| B-07 | Live Google Sign-In popup/redirect & session restoration across reload | **NOT VERIFIED** | Interactive Google OAuth popup/redirect, `auth.authStateReady()`, and forced `getIdToken(true)` against `gen-lang-client-0221706828`. | `src/services/firebaseClient.ts`, `src/App.tsx` | Requires browser session + 5 `VITE_FIREBASE_*` keys + domain in Firebase Auth Authorized Domains. | **Yes** |
| B-08 | Live Founder & Top Sensei `GET /v1/session` & role claim verification | **NOT VERIFIED** | Authenticated `GET /v1/session` returning `{ uid, role: "founder" \| "top_sensei", organisations }`. | `GET /v1/session` | Requires live Founder and Top Sensei Firebase ID tokens. | **Yes** |
| B-09 | Live unauthorised role rejection (Sensei / Shihan / Student / Parent) | **NOT VERIFIED** | Authenticated `GET /v1/session` with a real non-admin Firebase ID token verifying backend returns HTTP `403 ACCESS_DENIED` and UI displays `LoginScreen` (`status="access_denied"`). | `GET /v1/session`, `src/App.tsx`, `src/components/auth/LoginScreen.tsx` | Requires live non-admin account Firebase ID token. | **Yes** |
| B-10 | Live Organisation & Dashboard GET response shape validation | **NOT VERIFIED** | Authenticated `GET /v1/organizations`, `GET /v1/organizations/:orgId`, `GET /v1/organizations/:orgId/dashboard` against `OrganizationDto` and `DashboardResponse`. | `GET /v1/organizations*`, `src/types/api.ts`, `src/mappers/dojoFlowMappers.ts` | Requires live authenticated Founder/Top Sensei ID token. | **Yes** |
| B-11 | Live Dojos GET & cursor pagination | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/dojos?limit=100` and live `nextCursor` traversal. | `GET /v1/organizations/:orgId/dojos`, `src/services/dojoPagination.ts` | Requires live authenticated ID token. | **Yes** |
| B-12 | Live Students GET (roster, filters, details) & cursor pagination | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/students` and `GET /v1/organizations/:orgId/students/:studentId` against `StudentDto` (including legacy Firestore fields). | `GET /v1/organizations/:orgId/students*` | Requires live authenticated ID token. | **Yes** |
| B-13 | Live Attendance & Schedules GET + exhaustive multi-page lookup | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/attendance` and `GET /v1/organizations/:orgId/schedules` with live `nextCursor` pagination and date format compatibility. | `GET /v1/organizations/:orgId/attendance`, `GET /v1/organizations/:orgId/schedules` | Requires live authenticated ID token. | **Yes** |
| B-14 | Live Events (Tournaments) & Announcements GET | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/tournaments` and `GET /v1/organizations/:orgId/announcements` against `TournamentDto` / `AnnouncementDto`. | `GET /v1/organizations/:orgId/tournaments`, `GET /v1/organizations/:orgId/announcements` | Requires live authenticated ID token. | **Yes** |
| B-15 | Live Payments, Grading & Instructors GET (read-only views) | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/payments`, `/grading`, `/instructors` against DTOs and read-only UI tables. | `GET /v1/organizations/:orgId/{payments,grading,instructors}` | Requires live authenticated ID token. | **Yes** |
| B-16 | Live Reports GET (`/reports/:reportType`) | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/reports/{students,attendance,fees,grading,events}`. | `GET /v1/organizations/:orgId/reports/:type` | Requires live authenticated ID token. | **Yes** |
| B-17 | Live authorised media retrieval via API proxy | **NOT VERIFIED** | Authenticated `GET /v1/organizations/:orgId/media/:kind/:resourceId` returning image bytes and rendering via `AuthenticatedApiImage` blob URLs (org logo, dojo logo, student photo, tournament poster). | `GET /v1/organizations/:orgId/media/:kind/:resourceId`, `src/components/ui/AuthenticatedApiImage.tsx` | Requires live authenticated ID token and existing media resource IDs. | **Yes** |
| B-18 | Live browser E2E UI walkthrough (Dashboard + all 11 modules) | **NOT VERIFIED** | Interactive browser rendering with real production data across Dashboard, Dojos, Students, Instructors, Schedules, Attendance, Fees, Grading, Events, Announcements, Reports, and Settings. | `src/App.tsx`, `src/components/dashboard/DashboardView.tsx`, `src/components/modules/ModuleScreen.tsx` | Requires live authenticated browser session with `VITE_FIREBASE_*` configured. | **Yes** |

---

## C. Write Workflows Not Tested (Production Writes Prohibited)

All write workflows below were intentionally **NOT executed** against the deployed production API to comply with the read-only verification mandate. They require controlled QA in a staging/test organisation before production go-live.

| ID | Write Workflow | Status | Endpoint(s) & Frontend Drawer | Reason Not Tested | Blocks Production Write Rollout? |
| --- | --- | --- | --- | --- | --- |
| C-01 | Edit Organisation profile | **NOT VERIFIED** | `PATCH /v1/organizations/:orgId` (`OrganisationSettingsDrawer.tsx`) | Production PATCH prohibited. | Yes (staging/test QA required) |
| C-02 | Edit WhatsApp template defaults | **NOT VERIFIED** | `PATCH /v1/organizations/:orgId` (`WhatsAppTemplateDrawer.tsx`) | Production PATCH prohibited. | Yes (staging/test QA required) |
| C-03 | Immediate Language & Currency settings | **NOT VERIFIED** | `PATCH /v1/organizations/:orgId` (`ModuleScreen.tsx`) | Production PATCH prohibited. | Yes (staging/test QA required) |
| C-04 | Create & Edit Dojo | **NOT VERIFIED** | `POST/PATCH /v1/organizations/:orgId/dojos` (`DojoFormDrawer.tsx`) | Production POST/PATCH prohibited. | Yes (staging/test QA required) |
| C-05 | Archive / Reactivate Dojo | **NOT VERIFIED** | `PATCH /v1/organizations/:orgId/dojos/:dojoId` (`ModuleScreen.tsx`, `ConfirmDialog.tsx`) | Production PATCH prohibited. | Yes (staging/test QA required) |
| C-06 | Register & Edit Student | **NOT VERIFIED** | `POST/PATCH /v1/organizations/:orgId/students` (`StudentFormDrawer.tsx`) | Production POST/PATCH prohibited. | Yes (staging/test QA required) |
| C-07 | Archive / Reactivate Student | **NOT VERIFIED** | `PATCH /v1/organizations/:orgId/students/:studentId` (`StudentArchiveDialog.tsx`) | Production PATCH prohibited. | Yes (staging/test QA required) |
| C-08 | Create & Edit Tournament / Event | **NOT VERIFIED** | `POST/PATCH /v1/organizations/:orgId/tournaments` (`TournamentFormDrawer.tsx`) | Production POST/PATCH prohibited. | Yes (staging/test QA required) |
| C-09 | Create (single & multi-batch) & Edit Class Schedule | **NOT VERIFIED** | `POST/PATCH /v1/organizations/:orgId/schedules` (`ClassScheduleFormDrawer.tsx`) | Production POST/PATCH prohibited. | Yes (staging/test QA required) |
| C-10 | Weekly Schedule Builder & Share to Announcements | **NOT VERIFIED** | `POST /v1/organizations/:orgId/schedules`, `POST /v1/organizations/:orgId/announcements` (`WeeklyScheduleDrawer.tsx`) | Production POST prohibited. | Yes (staging/test QA required) |
| C-11 | Publish Class Notice | **NOT VERIFIED** | `POST /v1/organizations/:orgId/announcements` (`PublishNoticeDrawer.tsx`) | Production POST prohibited. | Yes (staging/test QA required) |
| C-12 | Mark & Update Session Attendance | **NOT VERIFIED** | `POST/PATCH /v1/organizations/:orgId/attendance` (`SessionAttendanceDrawer.tsx`) | Production POST/PATCH prohibited. | Yes (staging/test QA required) |
| C-13 | Record Fee Payment | **NOT VERIFIED** | `POST /v1/organizations/:orgId/payments` (`RecordPaymentDrawer.tsx`) | Production POST prohibited. | Yes (staging/test QA required) |
| C-14 | Media Uploads (Org Logo, Dojo Logo, Student Photo, Tournament Poster) | **NOT VERIFIED** | `POST /v1/organizations/:orgId/media` (`MediaUploader.tsx`) | Production media upload prohibited. | Yes (staging/test QA required) |

---

## Overall Release Recommendation

**Recommendation: HOLD — Do Not Release to Production Yet (Ready for Controlled Live QA Once Environment & CORS Prerequisites Are Completed).**

Offline build, TypeScript, static security guards, DTO mappers, pagination safety, validation alignment, Demo Mode isolation, and live unauthenticated/invalid-token rejection on the deployed Management API all **PASSED**. However, production release cannot be signed off until live authenticated read-only and controlled test-org write QA are actually executed with real Firebase accounts and the deployment origin's CORS/Firebase Auth configuration is confirmed.

---

## Exact List of Remaining Blockers

### Release Blockers (Must Be Resolved Before Production Release)

1. **Firebase Web App environment configuration missing in workspace (`.env`):**
   - Supply the 5 standard public Firebase Web App variables for `gen-lang-client-0221706828` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) and set `VITE_DOJOFLOW_DATA_MODE=api` in the target release environment.
2. **Backend CORS origin allowlist (`DOJOFLOW_ALLOWED_ORIGINS`) & Firebase Auth Authorized Domains:**
   - Live probe **B-06 FAILED**: the deployed API returned `403 ACCESS_DENIED ("Origin is not allowed.")` for `https://ais-pre-wrjb7ksk4ypqcdhvex6k2p-1073959350507.asia-southeast1.run.app` and `http://localhost:3000` (only `ais-dev-*` passed with `204`). Every staging/production Web Portal origin must be registered in both backend `DOJOFLOW_ALLOWED_ORIGINS` and Firebase Console → Authentication → Authorized domains.
3. **Unverified live authenticated read-only flows (B-07 through B-18):**
   - Execute a live browser QA pass with real Founder, Top Sensei, and non-admin (Sensei/Shihan/Student/Parent) accounts to verify Google Sign-In, ID token refresh, 403 non-admin rejection, live DTO compatibility across all GET endpoints, real `nextCursor` pagination, and authorised media blob rendering.
4. **Unverified live write workflows (C-01 through C-14):**
   - Execute controlled end-to-end create/edit/archive/upload tests in a non-production or designated QA organisation before opening writes to production users.

### Pending Backend Feature Dependencies (Documented & Explicitly Gated in UI — Not Blockers for Currently Implemented Scope)

1. **`AUD` currency support:** Backend Management API `Currency` enum (`functions/src/api/schema.ts`) currently accepts `INR | USD | EUR | GBP | AED | SGD | JPY` only; `AUD` is safely disabled in UI and rejected client-side until backend support is added.
2. **Bulk Student Import:** No batch import Management API endpoint exists (clearly marked unavailable on Web in `ModuleScreen.tsx`).
3. **Belt Promotions:** No atomic belt-promotion + student-rank sync endpoint exists (clearly marked read-only on Web in `ModuleScreen.tsx`).
4. **Instructor Account Management:** No Management API endpoint exists for Firebase Auth instructor provisioning/role-linking (clearly marked read-only on Web in `ModuleScreen.tsx`).

### Non-Blocking Follow-Up Observations (Minor)

1. **Reactivation toast copy (`src/components/modules/ModuleScreen.tsx:626`):** Still states `"Leaving history remains preserved unless cleared in Edit."`, while `StudentArchiveDialog.tsx` was updated to remove that claim. Align this toast copy in the next polish pass.
2. **Active student picker cap (`src/services/httpsApiServiceProvider.ts:1551–1599`):** `getAllStudentsInScope` defaults to `maxRecords = 500` (20 pages) without returning a `complete` boolean. Only relevant if a single dojo exceeds 500 active students.
