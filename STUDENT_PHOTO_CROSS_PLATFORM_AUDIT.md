# DojoFLOW Web — Student Photo Upload & Cross-Platform Display Audit

**Audit Type:** Read-Only Forensic Code & Contract Investigation  
**Scope:** DojoFLOW Web Portal (`src/`) and authoritative integration reference (`public/assets/aistudio/DOJOFLOW_WEB_INTEGRATION_REFERENCE_f22e67ae.md`, `public/assets/aistudio/ANDROID_FORM_SPECIFICATION_9fcd92ad.md`)  
**Constraints Respected:** Zero source edits, zero deployments, zero file uploads, zero production writes, zero Firebase Storage rule changes.

> **Visibility Note:** The Cloud Functions backend (`functions/src/api/media.ts`, `functions/src/api/index.ts`) and Android app (`StudentsScreen.kt`, `DojoRepository.kt`) reside in separate repositories outside this workspace. Every finding below distinguishes between **(1) directly proven in the Web source code** and **(2) contract-derived backend/Android causes requiring read-only inspection in those repositories**.

---

## Executive Summary

| Observed Problem | Primary Root Cause(s) | Proven in Web vs. Backend/Android |
|---|---|---|
| **1. Web-uploaded photo appears in Web preview but NOT in Android** | Web preview does **not** use the local `File`; it fetches back bytes via the backend Admin-SDK proxy (`GET /v1/organizations/:orgId/media/studentProfile/:studentId`), which bypasses Firebase Storage Security Rules and download tokens. Android loads `students.photoUrl` directly from Firestore/Storage and fails if `functions/src/api/media.ts` wrote a broken/un-tokenized URL, wrong `firebaseStorageDownloadTokens` metadata nesting, proxy path instead of Firebase download URL, mismatched bucket (`*.firebasestorage.app` vs `*.appspot.com`), or failed to update `students/{id}.photoUrl` in the named Firestore DB. | Web flow **proven**; cross-platform break occurs at **Backend `media.ts` ↔ Firestore/Storage ↔ Android loader**. |
| **2. Android-uploaded photo does NOT appear in Web** | Backend `media.ts` only recognizes existing Firebase download URLs matching the exact configured Storage host/bucket and expected path (`organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg`). If Android uploads to a different path, filename, or bucket (`*.appspot.com` vs `*.firebasestorage.app`), either: (a) backend returns a non-proxy URL which Web's `fetchMediaBlob` (`httpsApiServiceProvider.ts:1075–1089`) **silently rejects and returns `null`**, or (b) backend returns `404 MEDIA_UNAVAILABLE` on proxy read which Web **silently swallows into 2-letter initials** (`AuthenticatedApiImage.tsx:56–61`). | Web silent rejection/fallback **proven**; path/bucket mismatch requires **Backend/Android verification**. |
| **3. After selecting/uploading a photo in Web, the Save Student button becomes/remains inactive even though the preview shows the image** | **Directly proven in Web (`StudentFormDrawer.tsx:587`):** `MediaUploader` uploads immediately on file selection (out-of-band `POST /media`) and does **not** touch form text/chip values. `submitDisabled` is `!canWrite \|\| (isEdit && !editDiffState.hasChanges)`, where `editDiffState` (`validation.ts:564–596`) only diffs the 12 visible text/chip fields. Uploading a photo leaves `hasChanges === false`, so the primary Save button stays **disabled** while only `Cancel` is active, creating the false impression that the photo cannot be saved. | **100% proven directly in Web source code.** |

---

## Section A — `StudentFormDrawer.tsx` Audit

**Primary Source:** `src/components/modules/StudentFormDrawer.tsx`, `src/components/ui/FormDrawer.tsx`, `src/utils/validation.ts`, `src/components/modules/ModuleScreen.tsx`

### A.1 Image Selection & Preview Lifecycle
1. **Create Mode (`StudentFormDrawer.tsx:647–672`):**
   - `MediaUploader` is **not rendered** during new student registration.
   - Instead, the form renders an info panel stating that photo upload unlocks immediately after registration completes (to preserve `Idempotency-Key` retry safety and obtain the server-assigned `student.id`), accompanied by a local checkbox `"Open profile immediately after registration to upload photo"` (`continueToPhoto`, line 185, 659–670).
   - If `continueToPhoto` is checked, `onSaved` passes `openEditStudent: created.item` (`lines 534–537`), and `ModuleScreen.tsx:2792–2798` transitions the drawer directly into **Edit mode** (`mode: 'edit'`).
2. **Edit Mode (`StudentFormDrawer.tsx:631–646`):**
   - Renders `<MediaUploader>` with:
     - `kind="studentProfile"` (line 636)
     - `resourceId={activeStudent.id}` (line 637)
     - `dojoId={activeStudent.dojoId || undefined}` (line 638)
     - `currentMediaUrl={activeStudent.photoUrl}` (line 639)
     - `refreshKey={mediaVersion}` (line 645)
     - `onUploaded={() => onPhotoUploaded()}` (line 646)
   - Selecting a file triggers an **immediate multipart upload** inside `MediaUploader.handleFileChange` (`MediaUploader.tsx:94–139`) — independent of the drawer's `<form id="student-form">` submit handler.

### A.2 Local Object URL vs. Server URL in Preview
- **`MediaUploader` does NOT preview the raw local `File` selected by the user.**
- Exact preview chain:
  1. `MediaUploader.tsx:123–131` awaits `service.uploadMedia(...)` (`POST /v1/organizations/:orgId/media`), receives `{ kind, resourceId, mediaUrl }`, sets `previewUrl` to `uploaded.mediaUrl` (the relative API proxy path `/v1/organizations/:orgId/media/studentProfile/:studentId`), and increments `localRefresh`.
  2. `MediaUploader.tsx:145–152` passes `mediaUrl={previewUrl ?? currentMediaUrl}` to `<AuthenticatedApiImage>`.
  3. `AuthenticatedApiImage.tsx:45–55` calls `service.fetchMediaBlob(mediaUrl, signal)`, which executes an authenticated `GET /v1/organizations/:orgId/media/studentProfile/:studentId` (`httpClient.getBinary`) and converts the **server-returned JPEG `Blob`** into a temporary `blob:` object URL via `URL.createObjectURL(blob)` (revoked on cleanup/unmount at lines 66–68).
- **Critical diagnostic implication:** When the preview image appears inside `MediaUploader` after selecting a file, it proves the image **was uploaded to the Management API AND successfully downloaded back from Storage by the backend Admin-SDK proxy**.

### A.3 Upload Start / Completion / Error States
- Managed internally inside `MediaUploader.tsx:58–64` (`uploading`, `error`, `successNote`, `previewUrl`, `localRefresh`) — **not hoisted to `StudentFormDrawer`**.
- During upload (`uploading === true`):
  - `MediaUploader`'s file input and upload button are disabled and display `"Uploading..."` (`MediaUploader.tsx:166–177`).
  - **Gap:** `StudentFormDrawer` does not know `uploading` is in progress, so `FormDrawer`'s `Cancel` / `Close` / `Save` buttons are not guarded against closing mid-upload.
- On completion:
  - `MediaUploader` displays an inline green message `"Student Photo uploaded and linked."` (`MediaUploader.tsx:132, 186–191`) and calls `onPhotoUploaded()` (`StudentFormDrawer.tsx:646`).
  - `ModuleScreen.tsx:2800–2804` executes:
    - `await onDataMutated?.({ mediaChanged: true })` → increments `mediaVersion` and `dataVersion` (`App.tsx:504–510`).
    - `moduleState.retry()` → re-fetches the student roster in the background.
    - `showSuccessToast('Student photo updated.')`.
  - **State Sync Gap:** Neither `StudentFormDrawer`'s `detailStudent` (`StudentFormDrawer.tsx:181, 272`) nor `ModuleScreen`'s `studentDrawer.student` (`ModuleScreen.tsx:2778`) is updated with the new `photoUrl` when `onPhotoUploaded` fires (`useEffect` at lines 231–270 does not depend on `mediaVersion`). Only `MediaUploader`'s internal `previewUrl` holds the returned proxy path while the drawer remains open.
- On error:
  - `MediaUploader.tsx:134–136` catches and displays an inline `role="alert"` banner with `error.code`, `error.message`, and `error.requestId`.

### A.4 Save Button Disabled Conditions & Dirty-State Handling (Direct Proof of Problem 3)
- `StudentFormDrawer.tsx:586–587`:
  ```tsx
  submitLabel={isEdit ? 'Save Karateka Profile' : 'Register Karateka'}
  submitDisabled={!canWrite || (isEdit && !editDiffState.hasChanges)}
  ```
- `FormDrawer.tsx:129–136`:
  ```tsx
  <button
    type="submit"
    form={formId}
    disabled={submitting || submitDisabled}
  ```
- `StudentFormDrawer.tsx:339–352` computes `editDiffState` via `buildStudentPatchPayload` (`src/utils/validation.ts:564–596`), which compares **only** the 12 visible text/chip fields (`dojoId`, `fullName`, `dateOfBirth`, `admissionDate`, `gender`, `currentBelt`, `parentGuardianName`, `parentGuardianMobile`, `email`, `trainingMode`, `feePlan`, `city`) and `age` (if DOB changed).
- **Exact mechanism of Problem 3:**
  1. User opens **Edit Karateka Profile** (or arrives there automatically via `"Open profile immediately after registration to upload photo"`).
  2. All text/chip fields match `baselineValues`, so `editDiffState.hasChanges === false`, and the primary footer button (`Save Karateka Profile`) is **disabled**.
  3. User selects a student photo → `MediaUploader` uploads it immediately to `POST /v1/organizations/:orgId/media` and renders the uploaded portrait in the preview.
  4. Because photo upload happens out-of-band and never modifies `values`, `editDiffState.hasChanges` **remains `false`**.
  5. Result: The preview shows the uploaded photo, yet the primary Save button stays **inactive/disabled**, leaving only `Cancel` clickable. (The same UX contradiction also occurs in `DojoFormDrawer.tsx:494`, `TournamentFormDrawer.tsx:349`, and `OrganisationSettingsDrawer.tsx:274`.)
  6. Note: Even if the Save button were enabled without text changes, `StudentFormDrawer.tsx:548–551` and `httpsApiServiceProvider.ts:1521–1528` would reject an empty `PATCH` (`Update at least one field before saving`), because `photoUrl` is strictly server-managed and cannot be sent in `PATCH /students/:id`.

### A.5 Whether `photoUrl` Is Included in Registration / Update Payloads
- **Create payload (`StudentFormDrawer.tsx:494–521`):** Does **not** include `photoUrl`.
- **Update payload (`src/utils/validation.ts:537–596`):** Does **not** include `photoUrl`.
- **Service allowlist (`src/services/httpsApiServiceProvider.ts:1384–1417, 1476–1509`):** Explicitly excludes `photoUrl` and `rollNumber`.
- **Contract compliance:** This is **intentional and required** by `DOJOFLOW_WEB_INTEGRATION_REFERENCE_f22e67ae.md:138, 143, 245` (`photoUrl` is server-managed via `POST /v1/organizations/:orgId/media`; sending `photoUrl` in `POST/PATCH /students` returns `422 VALIDATION_ERROR`).

---

## Section B — `MediaUploader` & Media Service Audit

**Primary Sources:** `src/components/ui/MediaUploader.tsx`, `src/components/ui/AuthenticatedApiImage.tsx`, `src/services/httpsApiServiceProvider.ts`, `src/services/httpClient.ts`, `public/assets/aistudio/DOJOFLOW_WEB_INTEGRATION_REFERENCE_f22e67ae.md` (Section 7)

### B.1 Actual Upload Request & Response
- **Endpoint:** `POST {apiBaseUrl}/v1/organizations/{orgId}/media` (`httpsApiServiceProvider.ts:615–619`)
- **Headers (`httpClient.ts:167–180, 264–278`):**
  - `Authorization: Bearer <Firebase ID token>`
  - `X-Firebase-AppCheck: <token>` (only when App Check is configured)
  - `Accept: application/json`
  - `Content-Type` intentionally omitted so the browser sets `multipart/form-data; boundary=...`
- **Multipart FormData Parts (`httpsApiServiceProvider.ts:603–613`):**
  - `kind`: `"studentProfile"`
  - `resourceId`: `{studentId}`
  - `dojoId`: `{activeStudent.dojoId}` (included when non-empty; **required by API contract for `studentProfile`**)
  - `file`: `File` (`image/jpeg`, `image/png`, or `image/webp`; client checks `<= 5 MiB` at `MediaUploader.tsx:11–16, 105–119`)
- **Expected API Response (`src/types/api.ts:598–606`, Integration Ref line 274):**
  ```json
  {
    "item": {
      "kind": "studentProfile",
      "resourceId": "<studentId>",
      "mediaUrl": "/v1/organizations/<orgId>/media/studentProfile/<studentId>"
    }
  }
  ```
- **Persistence of returned `mediaUrl`:** `uploaded.mediaUrl` is a **persistent logical API proxy path** (not a temporary local blob URL or expiring signed URL). However, it is **Web-API-specific** and requires `Authorization: Bearer <Firebase ID token>` for Founder/Top Sensei roles — it is **not** a URL Android's image loader can directly fetch.

### B.2 Storage Path, Metadata & Android Compatibility (Contract vs. Risk Points)
Per `DOJOFLOW_WEB_INTEGRATION_REFERENCE_f22e67ae.md` lines 12, 274–286:
- **Configured Storage Bucket (Backend constant):** `gen-lang-client-0221706828.firebasestorage.app`
- **Canonical Storage Object Path for `studentProfile`:**
  ```text
  organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg
  ```
- **Server-side processing:** Sharp validates/decodes image (max 5 MiB, max 20 MP), normalizes to JPEG, writes to the canonical object path, and per line 274: *"Upload writes the corresponding existing model field (`students.photoUrl`) and stores a Firebase download URL with a token for Android compatibility."*
- **Critical Risk Explicitly Flagged in Reference (lines 286, 324):**
  - *"Existing Firebase download URLs are recognized **only for the configured Firebase Storage host/bucket and expected organization path**, then served through the authenticated proxy."*
  - *"Local emulator tests covered all five media kinds and download URL compatibility; **production bucket access and current deployed rule behavior are not proven by emulator tests.**"*

### B.3 Edge Case Found in `StudentFormDrawer.tsx:637` (`dojoId` on Transfer / Missing `dojoId`)
- `StudentFormDrawer.tsx:638` passes `dojoId={activeStudent.dojoId || undefined}` to `MediaUploader`.
- If a user edits a student's `Assigned Dojo Branch` in the form (`values.dojoId`) and uploads a photo *before* clicking Save, `MediaUploader` uploads under the **old** `activeStudent.dojoId`. After the user then saves the new `dojoId` via `PATCH /students/:id`, the student's `dojoId` changes while the Storage object remains under the old `dojos/{oldDojoId}/students/{studentId}/profile.jpg` path! If backend `GET /media/studentProfile/:studentId` resolves path using current `student.dojoId` rather than parsing the stored `photoUrl`, the image breaks immediately after branch transfer.

---

## Section C — API Integration & DTO Mapping Audit

### C.1 Complete End-to-End Upload & Retrieval Flow

```text
[WEB UPLOAD (Edit Mode Only)]
  StudentFormDrawer -> MediaUploader.handleFileChange()
    -> POST /v1/organizations/:orgId/media (multipart: kind=studentProfile, resourceId, dojoId, file)
      -> Backend media.ts (Admin SDK):
         1. Sharp normalizes image -> JPEG
         2. Uploads to gs://gen-lang-client-0221706828.firebasestorage.app/
            organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg
         3. Writes Firebase download URL (expected for Android) to Firestore students/{studentId}.photoUrl
         4. Returns { item: { kind, resourceId, mediaUrl: "/v1/organizations/:orgId/media/studentProfile/:studentId" } }
    -> MediaUploader sets previewUrl = uploaded.mediaUrl, increments localRefresh
    -> AuthenticatedApiImage calls service.fetchMediaBlob(mediaUrl)
      -> GET /v1/organizations/:orgId/media/studentProfile/:studentId (Authorization: Bearer <idToken>)
      -> Backend Admin SDK reads Storage bytes & returns image/jpeg
      -> Browser creates blob: URL via URL.createObjectURL(blob) -> renders <img>

[WEB RETRIEVAL (Roster Table & Edit Drawer)]
  GET /v1/organizations/:orgId/students (or /students/:studentId)
    -> Backend substitutes proxy path "/v1/organizations/:orgId/media/studentProfile/:studentId"
       ONLY IF stored students.photoUrl matches expected bucket + expected org/path pattern
    -> mapStudentDtoToViewModel() (src/mappers/dojoFlowMappers.ts:371)
       -> resolveApiMediaUrl(apiBaseUrl, dto.photoUrl) (src/config/env.ts:214-245)
    -> AuthenticatedApiImage (ModuleScreen.tsx:1191, StudentFormDrawer.tsx:632)
       -> service.fetchMediaBlob(student.photoUrl) (httpsApiServiceProvider.ts:1064-1105)
          - REJECTS (returns null) any URL not starting with "/v1/" or "${apiBaseUrl}/v1/"
          - REJECTS (returns null) any path containing query params (e.g., ?v=...) via regex on line 1085
          - SWALLOWS 404 / MEDIA_UNAVAILABLE / NOT_FOUND as null (lines 1095-1102)
       -> AuthenticatedApiImage.tsx:56-61 SWALLOWS all other errors -> renders 2-letter initials fallback
```

### C.2 DTO Mapping of `photoUrl`
- `src/types/api.ts:308`: `StudentDto.photoUrl?: string`
- `src/mappers/dojoFlowMappers.ts:371`: `photoUrl: resolveApiMediaUrl(apiBaseUrl, dto.photoUrl)`
- `src/config/env.ts:214–245` (`resolveApiMediaUrl`):
  - Relative path `/v1/organizations/:orgId/media/studentProfile/:studentId` → resolves to `${apiBaseUrl}/v1/organizations/:orgId/media/studentProfile/:studentId`.
  - Absolute `https://...` URL (e.g., an un-rewritten `https://firebasestorage.googleapis.com/...` URL returned if backend did not recognize Android's Storage path/bucket) → **passed through verbatim** by `resolveApiMediaUrl` (lines 222–227), and then **silently rejected as `null`** by `httpsApiServiceProvider.ts:1075–1080`!
  - Non-HTTP scheme (e.g., `gs://...`, `content://...`, `file://...`) → rejected as `undefined` by `resolveApiMediaUrl` (lines 234–236).

### C.3 Can Web Resolve Android-Generated Storage Paths & URLs?
- **Web itself NEVER resolves Firebase Storage paths or `firebasestorage.googleapis.com` URLs directly** (by architectural design, to avoid exposing direct Storage access or bypassing Management API authorization).
- Web relies **100%** on the Management API backend (`functions/src/api/media.ts` and student DTO serializer) to:
  1. Recognize Android's stored `students.photoUrl` and substitute the proxy path `/v1/organizations/:orgId/media/studentProfile/:studentId` in `GET /students` and `GET /students/:id`.
  2. Locate and stream the actual Storage object referenced by Android's `students.photoUrl` when Web calls `GET /v1/organizations/:orgId/media/studentProfile/:studentId`.
- **Two Web-side rigidity issues compound any backend mismatch:**
  1. **Strict no-query regex (`httpsApiServiceProvider.ts:1085`):** `!/^\/v1\/organizations\/[^/?#]+\/media\/[^/?#]+\/[^/?#]+$/.test(relativePath)` silently rejects any proxy path if the backend ever appends a cache-busting query string (`?v=...`).
  2. **Zero diagnostic visibility (`httpsApiServiceProvider.ts:1095–1102` + `AuthenticatedApiImage.tsx:56–61`):** Every `404 MEDIA_UNAVAILABLE`, `403`, un-rewritten URL rejection, or CORS failure is silently hidden behind the 2-letter initials avatar.

---

## Section D — Security Verification

| Security Control | Audit Result | Evidence |
|---|---|---|
| No direct Firebase Storage SDK in Web | **PASS** | `src/services/firebaseClient.ts:1–25` imports only `firebase/app`, `firebase/auth`, `firebase/app-check`. Grep across `src/` confirms zero `firebase/storage`, `firebase/firestore`, `getDownloadURL`, or `uploadBytes` references. |
| No public image bypass / unauthenticated `<img>` tags | **PASS** | All student, dojo, org, and tournament images render exclusively through `AuthenticatedApiImage` → `fetchMediaBlob` → `GET /v1/organizations/:orgId/media/:kind/:resourceId` with `Authorization: Bearer <Firebase ID token>` (`httpClient.ts:182–195, 265`). |
| No Bearer ID token leakage to external hosts | **PASS** | `httpsApiServiceProvider.ts:1071–1090` strictly validates that `fetchMediaBlob` only sends `Authorization` headers to the configured `apiBaseUrl` `/v1/organizations/:orgId/media/:kind/:resourceId` route. |
| No `javascript:` / `data:` URL injection | **PASS** | `resolveApiMediaUrl` (`src/config/env.ts:233–236`) blocks non-HTTP(S) schemes. |
| Firebase Storage rules preserved | **PASS** | No rules were weakened or modified. Recommended fixes below keep Firebase Storage rules strictly private and never make objects public (`makePublic()` must NOT be used). |

> **Security Note on Legacy Android Compatibility:** Per `DOJOFLOW_WEB_INTEGRATION_REFERENCE_f22e67ae.md:286`, Firebase download-token URLs (`?alt=media&token=<uuid>`) are bearer links kept strictly for existing Android client compatibility and should not be exposed in Web API responses or public pages. Long-term hardening should migrate Android image loading to authenticated Firebase Storage SDK reads (governed by Firebase Storage Security Rules) or authenticated API proxy reads, without ever making Storage objects public.

---

## Section E — Likely Root Causes Ranked by Evidence

### Problem 3 — Save Student Button Inactive After Photo Upload in Web

1. **[PROVEN — 100% Confirmed in Web Source] `submitDisabled` ignores out-of-band photo upload (`StudentFormDrawer.tsx:339–352, 587`):**
   - `MediaUploader` uploads immediately via `POST /v1/organizations/:orgId/media` without changing `values`.
   - `submitDisabled={!canWrite || (isEdit && !editDiffState.hasChanges)}` keeps `Save Karateka Profile` disabled whenever only a photo was uploaded.
   - Footer offers only `Cancel` (active) and `Save Karateka Profile` (disabled), contradicting user expectation that they must click Save to commit/finish.
2. **[PROVEN — Secondary Contributing UX/State Issue] Local `detailStudent` & `studentDrawer.student` not updated after `onPhotoUploaded` (`StudentFormDrawer.tsx:181, 646`, `ModuleScreen.tsx:2800–2804`):**
   - After upload, `MediaUploader` shows the new image only via its internal `previewUrl`; `detailStudent.photoUrl` and `studentDrawer.student.photoUrl` remain stale until the drawer closes and the roster finishes refetching.
3. **[PROVEN — Secondary UX Note] Live Vercel Deployment Drift (from prior audit):**
   - If testing occurred on the live Vercel URL, that URL was still serving the pre-parity Milestone 2 build (which had the exact same `submitDisabled` bug plus legacy `"Save Student"` / Web-only fields).

---

### Problem 1 — Web-Uploaded Photo Appears in Web Preview, Not in Android

1. **[HIGHEST LIKELIHOOD — Backend `functions/src/api/media.ts`] Invalid/missing `firebaseStorageDownloadTokens` metadata or incompatible `photoUrl` format written to Firestore by Admin SDK:**
   - Because Web's preview reads back via **Admin SDK** (`GET /v1/organizations/:orgId/media/studentProfile/:studentId`), Web succeeds even if the GCS object lacks a valid Firebase download token or the URL written to `students/{studentId}.photoUrl` is unusable by Android.
   - Common exact Admin SDK defects to check in `functions/src/api/media.ts`:
     - Writing `metadata: { firebaseStorageDownloadTokens: token }` instead of nested GCS custom metadata `metadata: { metadata: { firebaseStorageDownloadTokens: token } }`, causing Android's HTTP GET to `?alt=media&token=...` to fail with **403 Forbidden**.
     - Writing a relative proxy path (`/v1/...`) or an un-tokenized `storage.googleapis.com` URL into Firestore `students/{id}.photoUrl` instead of `https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<encodeURIComponent(objectPath)>?alt=media&token=<uuid>`.
     - Not URL-encoding `/` as `%2F` in the `/o/<encodedPath>` segment of the constructed Firebase download URL.
2. **[HIGH LIKELIHOOD — Joint Cause of Problems 1 & 2] Storage Bucket Name Mismatch (`*.firebasestorage.app` vs `*.appspot.com`):**
   - `DOJOFLOW_WEB_INTEGRATION_REFERENCE.md:12` specifies `gen-lang-client-0221706828.firebasestorage.app`.
   - If Android's `google-services.json` / Firebase Storage instance uses `gen-lang-client-0221706828.appspot.com` (or vice versa), URLs/objects written to one bucket format can fail to resolve or fail bucket-allowlist checks on the other platform.
3. **[MEDIUM–HIGH LIKELIHOOD — Joint Cause of Problems 1 & 2] Storage Path Mismatch or Android Client Caching:**
   - Backend `media.ts` writes strictly to `organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg`.
   - If Android loads student photos from a different Storage path (rather than reading `students.photoUrl`), or caches an earlier empty/old image for the same path without a unique token/version parameter, Android will not display the Web-uploaded image.
4. **[MEDIUM LIKELIHOOD — Backend Write Path Verification] `students/{studentId}.photoUrl` not persisted in the named Firestore database:**
   - Because `MediaUploader.tsx:130` immediately previews using `uploaded.mediaUrl` (which reads Storage directly by `kind` + `resourceId`), Web preview could still render if Storage succeeded while the Firestore write to named DB `ai-studio-android-dojoflow-d0903231-2003-4050-88a7-03b149b3d3ad` was skipped, wrote to the `(default)` DB, or updated a different field name.

---

### Problem 2 — Android-Uploaded Photo Does Not Appear in Web

1. **[HIGHEST LIKELIHOOD — Backend `media.ts` + Web `fetchMediaBlob` Interaction] Android Storage Path or Bucket Not Recognized by Backend Proxy Allowlist:**
   - `DOJOFLOW_WEB_INTEGRATION_REFERENCE.md:286` explicitly states: *"Existing Firebase download URLs are recognized **only for the configured Firebase Storage host/bucket and expected organization path**, then served through the authenticated proxy."*
   - If Android uploads student photos to **any** path other than `organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg` (e.g., `students/{studentId}/...`, `student_photos/...`, timestamped filename like `profile_1700000000.jpg`, `.png`, or an old `dojoId` prior to branch reassignment) OR to the legacy `*.appspot.com` bucket domain:
     - **Failure path A:** Backend leaves Android's raw `https://firebasestorage.googleapis.com/...` URL un-rewritten in `dto.photoUrl` (or blanks it). On Web, `resolveApiMediaUrl` passes it through, and `httpsApiServiceProvider.ts:1075–1080` **silently returns `null`**.
     - **Failure path B:** Backend substitutes `/v1/organizations/:orgId/media/studentProfile/:studentId`, and `GET /media/studentProfile/:studentId` returns **`404 MEDIA_UNAVAILABLE`** when looking up the hardcoded `profile.jpg` path or failing bucket/path validation. On Web, `httpsApiServiceProvider.ts:1095–1102` **silently returns `null`**.
     - In both failure paths, `AuthenticatedApiImage.tsx:83–90` renders the 2-letter initials fallback with no visible error.
2. **[MEDIUM LIKELIHOOD — Android Client Storage Format] Android Stored a Local Device URI or Non-Standard URL in `students.photoUrl`:**
   - If Android ever persisted a local URI (`content://...`, `file://...`) or an un-uploaded pending path in `students.photoUrl`, neither the backend proxy nor Web can resolve it.
3. **[LOW–MEDIUM LIKELIHOOD — Web Client Guard] Query String Rejection in `fetchMediaBlob` (`httpsApiServiceProvider.ts:1085`):**
   - If the backend ever appends a version/cache-bust query string (`?v=...`) to the returned proxy path, Web's strict regex `/^\/v1\/organizations\/[^/?#]+\/media\/[^/?#]+\/[^/?#]+$/` will silently reject it and return `null`.

---

## Section F — Exact Diagnostic Checks to Run First (Read-Only, Before Writing Code)

To pinpoint the exact backend/Android mismatch in under 2 minutes without modifying any production data:

1. **Inspect two real Firestore documents** in database `ai-studio-android-dojoflow-d0903231-2003-4050-88a7-03b149b3d3ad` → collection `students`:
   - **Record A (photo uploaded on Web):** Record the exact raw `photoUrl` string (mask the token value), `dojoId`, and `orgId`.
   - **Record B (photo uploaded on Android):** Record the exact raw `photoUrl` string (mask the token value), `dojoId`, and `orgId`.
   - Compare: bucket host (`*.firebasestorage.app` vs `*.appspot.com`), decoded Storage object path (`/o/...`), presence of `?alt=media&token=...`, and file name/extension.
2. **Inspect the Management API `GET /v1/organizations/:orgId/students/:studentId` response** for Record B (Android-uploaded photo):
   - Check whether `item.photoUrl` was rewritten to `/v1/organizations/:orgId/media/studentProfile/:studentId`, left as a raw `firebasestorage.googleapis.com` URL, or omitted/empty.
3. **Inspect the Management API `GET /v1/organizations/:orgId/media/studentProfile/:studentId` HTTP status** for Record B:
   - Check whether it returns `200 image/jpeg`, `404 MEDIA_UNAVAILABLE`, `403 ACCESS_DENIED`, or a CORS error.
4. **Inspect `functions/src/api/media.ts`** (in the backend repo):
   - Verify GCS upload uses nested `metadata: { metadata: { firebaseStorageDownloadTokens: token } }` and encodes the Storage path with `encodeURIComponent(objectPath)`.
   - Verify `parseStoredMediaUrl` / proxy read supports the exact bucket host and Storage path format produced by Android (including timestamped filenames or prior `dojoId` within the same `orgId`).

---

## Section G — Recommended Corrections (No Code Modified in This Audit)

### 1. Web Frontend Corrections (Fix Problem 3 & Improve State/Diagnostics — Security Preserved)
1. **Fix `StudentFormDrawer.tsx` (and `FormDrawer.tsx`) Post-Photo-Upload Footer UX (Fixes Problem 3):**
   - Track a local boolean `photoUploadedInSession` (reset on drawer open/session change, set to `true` inside `onUploaded`).
   - When `isEdit && photoUploadedInSession && !editDiffState.hasChanges`:
     - Clearly indicate in the drawer footer (or switch the secondary `Cancel` button label to `"Done"` / `"Close"` and show `"Photo saved"` helper text next to the disabled `"Save Karateka Profile"` button, OR allow clicking a `"Done"` button to close cleanly) so the user immediately understands that the photo is already saved to the server and no further text-field save is required.
   - Disable closing the drawer (`Cancel` / backdrop / `Escape`) while `MediaUploader` is actively `uploading` (expose an optional `onUploadingChange?: (uploading: boolean) => void` callback from `MediaUploader`).
   - Update `detailStudent` in `StudentFormDrawer.tsx` when `onUploaded(item)` returns `item.mediaUrl` (resolved via `resolveApiMediaUrl`), so local drawer state stays in sync with the uploaded photo even before the background roster refresh finishes.
   - Apply the same footer clarity pattern consistently to `DojoFormDrawer.tsx`, `TournamentFormDrawer.tsx`, and `OrganisationSettingsDrawer.tsx`.
2. **Relax `fetchMediaBlob` Query-Param Guard Safely (`src/services/httpsApiServiceProvider.ts:1085`):**
   - Continue strictly enforcing same-origin `apiBaseUrl` + `/v1/organizations/:orgId/media/:kind/:resourceId`, while allowing an optional benign cache-busting query string (e.g., `?v=...`) if the backend introduces one, without weakening path-traversal or origin checks.
3. **Preserve Strict Security in `AuthenticatedApiImage.tsx`:**
   - Never fall back to unauthenticated direct `<img src="https://firebasestorage.googleapis.com/...">` loading; keep all Web media reads strictly on the authenticated Management API proxy.

### 2. Backend (`functions/src/api/media.ts`) & Android Alignment Corrections (Fix Problems 1 & 2 — Without Weakening Storage Rules)
1. **Ensure Web Uploads Produce Valid Android-Compatible Download URLs (Fixes Problem 1):**
   - In `functions/src/api/media.ts`, verify that Admin SDK upload writes the token inside GCS custom metadata (`metadata: { contentType: 'image/jpeg', metadata: { firebaseStorageDownloadTokens: downloadToken } }`), uses the project's canonical active Storage bucket matching Android, properly URL-encodes the object path in `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(objectPath)}?alt=media&token=${downloadToken}`, and writes it to `students/{studentId}.photoUrl` in the named Firestore database (`ai-studio-android-dojoflow-d0903231-2003-4050-88a7-03b149b3d3ad`).
   - Do **not** call `file.makePublic()` and do **not** open Storage rules to public reads.
2. **Align Android & Backend Storage Path / Bucket Recognition (Fixes Problem 2):**
   - Confirm Android's exact Storage upload path and bucket name in `StudentsScreen.kt` / `DojoRepository.kt`.
   - In `functions/src/api/media.ts`, ensure the authenticated proxy (`GET /v1/organizations/:orgId/media/studentProfile/:studentId`) and student DTO serializer:
     - Resolve the Storage object **from the student document's verified `photoUrl`** (not solely a hardcoded `dojos/{currentDojoId}/.../profile.jpg` lookup), validating that the parsed bucket belongs strictly to project `gen-lang-client-0221706828` (supporting both the configured `.firebasestorage.app` and legacy `.appspot.com` bucket aliases if Android uses the other) and that the object path belongs strictly to the authorized `orgId` (and valid student/dojo ownership scope — preventing cross-org path traversal).
     - Recognize Android's actual student photo path pattern (including any legacy/timestamped filename or pre-transfer `dojoId` within the same `orgId`) so `GET /students` rewrites it to `/v1/organizations/:orgId/media/studentProfile/:studentId` and `GET /media/studentProfile/:studentId` streams the bytes with proper authentication/authorization.
3. **Keep Firebase Storage Rules Intact:**
   - Do not weaken Firebase Storage Security Rules or make student photos publicly readable. Maintain authenticated role-checked proxy access for Web and authenticated/tokenized access for existing Android builds.
