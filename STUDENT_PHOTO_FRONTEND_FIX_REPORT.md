# DojoFLOW Web — Student Photo Upload & Display Frontend Fix Report

**Scope:** React Web frontend corrections aligned with:
1. `STUDENT_PHOTO_CROSS_PLATFORM_AUDIT.md`
2. `ANDROID_STUDENT_PHOTO_INTEROPERABILITY_AUDIT.md`
3. `STUDENT_PHOTO_BACKEND_FIX_REPORT.md`

**Guardrails Respected:** Modified React frontend workspace files only. No backend Cloud Functions, Android source, Firebase configuration, Storage rules, Firestore records, or deployments were touched. Zero direct `firebase/storage` or `firebase/firestore` SDK imports were introduced.

---

## 1. Files Changed

| File | Summary of Change |
|---|---|
| `src/types/api.ts` | Added `'PHOTO_TRANSFER_REQUIRED'` to the `ApiErrorCode` union type to align with the backend's HTTP 409 branch-transfer rejection contract. |
| `src/services/httpsApiServiceProvider.ts` | Hardened and improved `fetchMediaBlob` diagnostics: empty `mediaUrl` returns `null` (genuinely no image), invalid/non-proxy/traversal/external URLs throw a sanitized `INVALID_MEDIA_URL` error without reflecting raw URLs or bearer tokens and without sending any network request, and `401`/`403`/`404`/`MEDIA_UNAVAILABLE`/`5xx` API errors propagate instead of being silently swallowed into `null`. |
| `src/components/ui/AuthenticatedApiImage.tsx` | Exported `MediaLoadError` and `formatSafeMediaLoadError`; separated genuinely missing photos (clean 2-letter initials fallback, `data-media-status="empty"`) from failed image retrieval (distinct error avatar with `data-media-status="error"` + `data-media-error-code`, clickable retry button when retryable and not externally handled, optional `onLoadError` callback for parent banners); preserved strict temporary `blob:` URL revocation via `URL.revokeObjectURL` on change, retry, or unmount. Never exposes ID tokens, download tokens, or raw URLs. |
| `src/components/ui/MediaUploader.tsx` | Added `onUploadingChange` lifecycle callback to lock parent drawers during active uploads; wired `AuthenticatedApiImage` `onLoadError` to display a sanitized inline retrieval warning banner with an active `Retry` button for retryable failures; updated completion feedback (`<mediaLabel> saved and linked.`); guaranteed complete state reset (`previewUrl`, `error`, `loadError`, `successNote`, `localRefresh`) when switching resources (`resourceId` changes); guaranteed upload errors unlock the upload control for immediate retry. |
| `src/components/ui/FormDrawer.tsx` | Added `busy`, `footerNotice`, and `primaryDoneAction` props. When `busy` is true (active upload), Escape key, backdrop click, close button, and footer actions are locked against accidental closure. When `primaryDoneAction` is true (media saved in session, no text fields changed), displays a green confirmation notice (`Photo saved` / `Logo saved` / `Poster saved`) and an active `Done` button alongside the disabled Save button so no empty `PATCH` can ever be submitted. |
| `src/components/modules/StudentFormDrawer.tsx` | Tracked `photoUploadedInSession`, `photoUploading`, and `uploadedMediaUrlRef` (reset on drawer open or student switch); synchronized `detailStudent.photoUrl` immediately on upload and guarded against stale in-flight `getStudent` responses overwriting newly uploaded `photoUrl`; wired `busy`, `footerNotice="Photo saved"`, and `primaryDoneAction` while retaining normal `Save Karateka Profile` behavior when text fields also change; implemented explicit `409 PHOTO_TRANSFER_REQUIRED` handling displaying a clear recoverable banner and inline `Assigned Dojo Branch` message while preserving all edited form fields, keeping the existing photo intact, and never auto-retrying or attempting Storage migration. Preserved exact 16-control Android form parity. |
| `src/components/modules/DojoFormDrawer.tsx` | Applied consistent `logoUploadedInSession`, `logoUploading`, and `uploadedLogoUrl` lifecycle tracking, upload-in-progress closure lock, `Logo saved` footer confirmation, and active `Done` action when no text fields changed. |
| `src/components/modules/TournamentFormDrawer.tsx` | Applied consistent `posterUploadedInSession`, `posterUploading`, and `uploadedPosterUrl` lifecycle tracking, upload-in-progress closure lock, `Poster saved` footer confirmation, and active `Done` action when no text fields changed. |
| `src/components/modules/OrganisationSettingsDrawer.tsx` | Applied consistent `logoUploadedInSession`, `logoUploading`, and `uploadedLogoUrl` lifecycle tracking, upload-in-progress closure lock, `Logo saved` footer confirmation, and active `Done` action when no text fields changed. |
| `src/components/modules/ModuleScreen.tsx` | Updated `onPhotoUploaded`, `onLogoUploaded`, and `onPosterUploaded` callbacks to immediately synchronize the open drawer entity's `photoUrl` / `logoUrl` / `posterUrl` alongside `onDataMutated({ mediaChanged: true })` and `moduleState.retry()`, ensuring close-and-reopen displays the uploaded image immediately. |
| `tests/studentPhotoMedia.test.ts` | Added 10 focused automated tests covering authenticated media proxy fetches, direct download-token URL rejection without token leakage, path-traversal rejection, `MEDIA_UNAVAILABLE`/`ACCESS_DENIED` propagation, sanitized error formatting, empty-PATCH prevention, `409 PHOTO_TRANSFER_REQUIRED` error propagation, DTO mapping, and direct Firebase Storage/Firestore import guardrails. |
| `STUDENT_PHOTO_FRONTEND_FIX_REPORT.md` | This implementation and verification report. |

---

## 2. Root Causes Addressed

1. **Inactive Save Button After Photo Upload (`StudentFormDrawer.tsx` + `FormDrawer.tsx` + sibling drawers):**
   - Out-of-band `MediaUploader` uploads persist the photo directly via `POST /v1/organizations/:orgId/media` without changing form field values, leaving `editDiffState.hasChanges === false`. Previously, only `Cancel` was active while the primary Save button remained disabled with no footer indication that the photo was already saved.
2. **Stale Drawer Media State & Upload Closure Race (`StudentFormDrawer.tsx`, `MediaUploader.tsx`, `ModuleScreen.tsx`):**
   - `MediaUploader` kept `previewUrl` locally while `detailStudent.photoUrl` and `studentDrawer.student.photoUrl` remained stale until roster refetch finished, and drawers could be closed mid-upload via Escape, backdrop click, or `Cancel`.
3. **Silent Swallowing of Media Retrieval Failures (`httpsApiServiceProvider.ts`, `AuthenticatedApiImage.tsx`, `MediaUploader.tsx`):**
   - `fetchMediaBlob` previously converted invalid/non-proxy URLs and `404`/`MEDIA_UNAVAILABLE` errors into `null`, and `AuthenticatedApiImage` swallowed all failures into the same 2-letter initials placeholder used for genuinely missing photos—hiding real proxy, authorization, or Storage availability issues with no retry path.
4. **Dojo Transfer Rejection for Photo-Bearing Students (`StudentFormDrawer.tsx`, `types/api.ts`):**
   - Aligned with the backend fix (`STUDENT_PHOTO_BACKEND_FIX_REPORT.md`) where `PATCH /students/:id` returns `409 PHOTO_TRANSFER_REQUIRED` when changing `dojoId` while an existing photo points to the old dojo path. Handled explicitly as a recoverable business-rule condition that preserves all other edits and does not clear the photo or auto-retry.

---

## 3. Behaviour Before vs. After

| Workflow / Scenario | Behaviour Before | Behaviour After |
|---|---|---|
| **Photo-only upload in Edit Student** | Photo uploaded immediately and previewed, but `Save Karateka Profile` stayed disabled with only `Cancel` active and no footer confirmation. | Footer displays green **`Photo saved`** confirmation + active **`Done`** button while `Save Karateka Profile` stays disabled (never sending an empty `PATCH`). Clicking `Done` closes cleanly with 0 `PATCH` requests. |
| **Photo upload + text field edit in same session** | Worked, but no footer photo confirmation or upload-in-progress closure lock. | Footer keeps `Photo saved` confirmation, switches actions to `Cancel` + active **`Save Karateka Profile`**, and submits **only** the changed text fields via diff-only `PATCH` without re-uploading the photo or sending `photoUrl`. |
| **Active upload in progress** | User could accidentally close the drawer via Escape, backdrop click, `X`, or `Cancel` mid-upload. | Drawer locks Escape, backdrop click, `X`, and footer buttons via `busy={photoUploading}` until upload settles. |
| **Upload failure & retry** | Error shown inline, but no explicit session lock/unlock tracking. | Error displays with `code` and `requestId`; `photoUploading` unlocks; `photoUploadedInSession` remains `false`; file input resets and Upload/Replace button stays usable for immediate retry. |
| **Close & reopen / switching students** | `detailStudent` and `studentDrawer.student` stayed stale until background list refetch completed. | `detailStudent.photoUrl` and `ModuleScreen` drawer state sync immediately on upload; roster refreshes via `onDataMutated({ mediaChanged: true })` + `moduleState.retry()`; switching students resets session flags, clears stale preview, and revokes prior `blob:` URLs. |
| **Genuinely missing photo vs. failed image fetch** | Both rendered identical 2-letter initials with zero error indication or retry path. | Empty/missing `photoUrl` renders clean 2-letter initials (`data-media-status="empty"`). Failed proxy fetches (`401`, `403`, `404 MEDIA_UNAVAILABLE`, `INVALID_MEDIA_URL`, `5xx`) render a distinct error indicator (`data-media-status="error"`), surface sanitized inline diagnostics + `Retry` button inside `MediaUploader` (and clickable retry icon on retryable standalone avatars), and never expose tokens or raw URLs. |
| **Dojo transfer with existing photo (`409 PHOTO_TRANSFER_REQUIRED`)** | Displayed generic API error banner without field context. | Displays clear recoverable explanation in both top alert banner and inline under `Assigned Dojo Branch`, preserves all other edited form values, keeps existing photo untouched, and never auto-retries or attempts Storage migration. |
| **Dojo / Tournament / Organisation media uploads** | Same inactive-Save UX after logo/poster upload and no upload closure lock. | Consistent `Logo saved` / `Poster saved` confirmation, active `Done` button when no text fields changed, `busy` closure lock, and synchronized drawer media URLs. |

---

## 4. Tests Added & Actual Results

### A. Automated Unit, Service & Security Tests (`npx tsx --test tests/studentPhotoMedia.test.ts`)
**Result: 10 passed, 0 failed**

| # | Test Case | Result |
|---|---|---|
| 1 | `fetchMediaBlob` returns `null` for genuinely empty `photoUrl` without issuing network requests | **PASS** |
| 2 | `fetchMediaBlob` rejects direct Firebase download-token URLs (`INVALID_MEDIA_URL`) without leaking tokens or sending ID tokens externally (0 `fetch` calls) | **PASS** |
| 3 | `fetchMediaBlob` rejects path traversal (`..`) and query-injected proxy paths (0 `fetch` calls) | **PASS** |
| 4 | `fetchMediaBlob` fetches authenticated proxy bytes with `Authorization: Bearer <ID token>` and `X-Firebase-AppCheck` header | **PASS** |
| 5 | `fetchMediaBlob` propagates `404 MEDIA_UNAVAILABLE` and `403 ACCESS_DENIED` instead of silently returning `null` | **PASS** |
| 6 | `formatSafeMediaLoadError` categorizes `401`/`403`/`404`/`INVALID_MEDIA_URL` cleanly without reflecting sensitive tokens or URLs | **PASS** |
| 7 | `buildStudentPatchPayload` and `updateStudent` never submit empty `PATCH` or `photoUrl` | **PASS** |
| 8 | `updateStudent` surfaces `409 PHOTO_TRANSFER_REQUIRED` cleanly without retrying (1 `PATCH` call) | **PASS** |
| 9 | `mapStudentDtoToViewModel` resolves relative proxy path against API base URL and maps empty `photoUrl` to `undefined` | **PASS** |
| 10 | Security guardrail: zero direct `firebase/storage` or `firebase/firestore` imports anywhere in `src/` | **PASS** |

### B. Headless Chromium Interactive UI Verification (`playwright-cli` against live rendered `StudentFormDrawer`, `MediaUploader`, `AuthenticatedApiImage`, `FormDrawer` — offline mock service, temporary harness deleted after run)
**Result: 6 / 6 interactive scenarios PASSED**

| # | Interactive Browser Scenario | Observed Chromium Verification Results | Result |
|---|---|---|---|
| 1 | **Photo-only upload, Done close, blob revocation & reopen** | Initially `data-media-status="empty"` (0 alerts); after PNG upload, `<img src="blob:..." data-media-status="loaded">` rendered, `Photo saved` displayed, `Done` active, `Save Karateka Profile` disabled, `uploadCallsCount: 1`, `rosterRefreshCount: 1`; clicking `Done` closed drawer with `updateCallsAfterDone: 0` (zero empty PATCH) and revoked the created blob URL (`revoked: 1 / created: 1`); reopening Student A showed the uploaded portrait with fresh reset session (`Photo saved: false`, `Done: false`). | **PASS** |
| 2 | **Simultaneous photo upload + text edit** | Uploading photo then changing `City` to `"Madurai"` re-enabled `Save Karateka Profile` while keeping `Photo saved` visible; clicking Save issued `newUploads: 1` (no duplicate upload) and `submittedPatch: { "city": "Madurai" }` (no `photoUrl`). | **PASS** |
| 3 | **Upload failure & retry** | First upload rejecting with `500 INTERNAL` showed `INTERNAL: Simulated transient upload failure. Request ID: req-upload-500`, kept `Photo saved` false, and kept `Upload Student Photo` enabled; retrying succeeded, rendered preview, and showed `Photo saved` + `Done`. | **PASS** |
| 4 | **Drawer session reset on student switch** | Switching from Student B (just uploaded) to another student cleared `Photo saved`, cleared `Done`, revoked prior blob URL (`blobRevokedOnSwitch: true`), and retained zero stale preview. | **PASS** |
| 5 | **Image-fetch failure diagnostics, retry & token protection** | `404 MEDIA_UNAVAILABLE` displayed `data-media-status="error"`, `data-media-error-code="MEDIA_UNAVAILABLE"`, and active `Retry` button; clicking `Retry` recovered image (`recoveredAfterRetry: true`, `alertsAfterRecovery: 0`); invalid Firebase download-token URL showed `INVALID_MEDIA_URL` with `tokenLeakedInDom: false` and `rawHostLeakedInDom: false`. | **PASS** |
| 6 | **`409 PHOTO_TRANSFER_REQUIRED` on dojo transfer** | Changing `Assigned Dojo Branch` to `dojo-annanagar` and `City` to `"Trichy"` returned `409 PHOTO_TRANSFER_REQUIRED`: drawer remained open, top alert and inline `Assigned Dojo Branch` error rendered with `Request ID: req-transfer-409`, `preservedCityValue: "Trichy"`, `preservedDojoValue: "dojo-annanagar"`, `photoStillDisplayed: true`, and `patchCallCount: 1` (no automatic retry). | **PASS** |

---

## 5. TypeScript & Production Build Results

| Check | Command / Tool | Result |
|---|---|---|
| TypeScript check | `lint_applet` (`tsc --noEmit`) | **PASS** (0 errors) |
| Production build | `compile_applet` (`vite build`) | **PASS** (compiled cleanly into `dist/`) |
| Focused automated tests | `npx tsx --test tests/studentPhotoMedia.test.ts` | **PASS** (10/10 passed) |
| Security check (direct Firebase Storage/Firestore SDK) | Automated test #10 + static scan of `src/` | **PASS** (0 violations) |

---

## 6. Remaining Limitations

1. **Live End-to-End Cross-Platform QA Pending Deployment:** Because neither the backend Cloud Functions fixes (`STUDENT_PHOTO_BACKEND_FIX_REPORT.md`) nor these Web frontend fixes have been deployed yet, live end-to-end verification across Vercel Web ↔ deployed Cloud Functions ↔ Android app remains pending coordinated deployment and emulator/staging QA (including the backend's `functions/test-emulator/apiEmulator.test.js` run noted in `STUDENT_PHOTO_BACKEND_FIX_REPORT.md`).
2. **Photo-Bearing Dojo Transfer Workflow:** As documented in `STUDENT_PHOTO_BACKEND_FIX_REPORT.md`, transferring a student who has an existing photo to another dojo branch remains intentionally blocked by `409 PHOTO_TRANSFER_REQUIRED` until a dedicated backend photo-migration workflow is approved and implemented; the Web UI now surfaces this condition cleanly without losing other edits.
3. **Create-Mode Two-Step Photo Upload:** Per the backend contract (`POST /v1/organizations/:orgId/media` requires an existing `resourceId` student document and `POST /students` excludes server-managed `photoUrl`), new student registration retains its two-step flow (`Register New Karateka` → optional `"Open profile immediately after registration to upload photo"` → `MediaUploader` in Edit mode).
