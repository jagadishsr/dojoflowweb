# DojoFLOW Web — Student Form Android UI Parity Correction & Verification Report

**Authoritative Reference:** `ANDROID_FORM_SPECIFICATION.md` (Section 3.1 — `StudentsScreen.StitchStudentRegistrationDialog`, 16 displayed controls)
**Component Audited & Verified:** `src/components/modules/StudentFormDrawer.tsx` (the sole Student Registration and Edit component in the Web Portal)
**Scope:** UI parity correction and real-browser verification only. No Android code, backend schema/API contracts, Firebase rules, or unrelated modules were changed. No production writes or deployments were performed.

---

## 1. Root Cause: Why Live Vercel Still Showed Web-Only Fields

Inspection of the workspace source (`src/components/modules/StudentFormDrawer.tsx`) and compiled production bundle (`dist/`) confirmed that:

1. All 18 Web-only fields from Milestone 2 (`Designation / Squad Role`, `Membership Status`, `Father's Name`, `Mother's Name`, `Student Mobile`, `Emergency Contact`, `Selected Plan Rate`, `Batch / Class`, `Training Type`, `Training Location`, `Training Address`, `Online Meeting Info`, `Residential Street Address`, `Locality / Area`, `State`, `Country`, `Postal / PIN Code`, and `Administrator Notes`) had already been removed from `src/components/modules/StudentFormDrawer.tsx` in this workspace during the Android Form Parity pass.
2. However, because every prompt explicitly prohibited deployment (`Do not deploy`), the live Vercel URL was never updated with the post-parity build and is therefore still serving the older pre-parity Milestone 2 deployment.
3. During this correction pass, one subtle DOM/visual ordering discrepancy inside `StudentFormDrawer.tsx` was identified and fixed: Controls 14, 15, and 16 previously nested the Quick Tuition Plan chips inside Control 14's column *before* Control 15 (`City`) in the DOM. They have now been reordered so both visual layout and DOM order strictly follow Android Section 3.1 (`14. Tuition Plan` → `15. City` → `16. Quick tuition plan chips`).

**Action required to update live Vercel (after review):** Deploy the verified production build from this workspace to Vercel. No deployment was executed during this task per instructions.

---

## 2. Exact Files Modified

| File | Change |
|---|---|
| `src/components/modules/StudentFormDrawer.tsx` | Reordered Controls 14 (`Tuition Plan (e.g. Monthly)`), 15 (`City`), and 16 (`Quick tuition plan chips`: `Monthly`, `Quarterly`, `Annual`) so visual reading order and DOM order strictly match Android Section 3.1; added `role="group"`, `aria-label="Quick tuition plan selections"`, and `aria-pressed` semantics to Control 16 chips; updated section header comment to match. |
| `STUDENT_FORM_PARITY_CORRECTION.md` | Created this verification and correction report. |

No other source files, backend files, API contracts, Firebase configs, or unrelated modules were modified.

---

## 3. Before / After Visible Field Comparison

### 3.1 Exact 16 Android Controls Rendered (`StudentFormDrawer.tsx`)

| # | Android Section 3.1 Control | Rendered Web Label / Control | Default (Create) | Create / Edit Parity & Rules |
|---|---|---|---|---|
| 1 | Student portrait | **Edit:** `MediaUploader` (`Student Portrait` / `Student Photo` button). **Create:** `Student Portrait` deferred-upload notice + local client-side option `"Open profile immediately after registration to upload photo"` (never sent in API payload; preserves idempotent retry safety before server-generated student ID exists). | None | Matches Web API constraint (`POST /students` before `POST /students/:id/media`) while preserving existing photo upload flow. |
| 2 | Student Full Name * | `Student Full Name *` (`#student-fullName`, text) | `""` | Required trimmed nonblank in Create & Edit. |
| 3 | Date of Birth * | `Date of Birth *` (`#student-dob`, date picker serialized as `DD-MM-YYYY`) | `""` | Create requires parseable non-future date. Edit allows blank only if legacy `age > 0`; rejects future dates. |
| 4 | Student ID (read-only) | `Student ID (Auto)` on Create / `Student ID` on Edit (`#student-id-readonly`, disabled & read-only) | `"Assigned automatically on save"` | Displays permanent server-generated `rollNumber` / `memberId` on Edit. Never sent in payload. |
| 5 | Age (calculated, read-only) | `Age (from DOB)` (`#student-age-readonly`, disabled & read-only) | `"Auto"` | Live-calculated from DOB (`{n} yrs`); falls back to legacy `age` if DOB blank on Edit; otherwise `"Auto"`. |
| 6 | Admission / Joining Date | `Admission / Joining Date` (`#student-admissionDate`, clearable date picker, `DD-MM-YYYY`) | Today's date | Optional, clearable via `Clear` button, future dates allowed. |
| 7 | Gender | `Gender:` radiogroup chips: `Male`, `Female`, `Other` | `Male` | Single-select in Create & Edit. |
| 8 | Current Belt Rank | `Current Belt Rank:` radiogroup chips: `White (9th Kyu)`, `Yellow (8th Kyu)`, `Orange`, `Green`, `Blue`, `Purple`, `Brown`, `Black` | `White (9th Kyu)` | Single-select in Create & Edit. |
| 9 | Parent / Guardian Full Name | `Parent / Guardian Full Name` (`#student-guardianName`, text) | `""` | Optional in Create & Edit. |
| 10 | Parent / Guardian Mobile * | `Mobile (+91...) *` (`#student-guardianMobile`, tel, inside `Parent / Guardian & Emergency` section) | `"+91 "` | Required; trimmed length >= 8 characters in Create & Edit. |
| 11 | Email | `Email` (`#student-email`, email) | `""` | Optional in Create & Edit. |
| 12 | Assigned Dojo Branch (conditional) | `Assigned Dojo Branch` (`#student-dojoId`, select formatted `{name} — {locality \|\| city}`) | Active dojo / selected dojo | **Hidden** when `selectableDojos.length <= 1` (assigned internally); **Shown** ONLY when `> 1` branch exists. Identical rule in Create & Edit. |
| 13 | Training Mode | `Training Mode:` radiogroup chips: `Dojo Regular` (`DOJO`), `Private 1-on-1` (`PRIVATE`), `Online` (`ONLINE`) | `DOJO` | Single-select in Create & Edit. |
| 14 | Tuition Plan | `Tuition Plan (e.g. Monthly)` (`#student-feePlan`, editable text) | `"Monthly"` | Optional free-text in Create & Edit. |
| 15 | City | `City` (`#student-city`, text) | `"Chennai"` (Create) / preserved stored value (Edit) | Optional in Create & Edit. |
| 16 | Quick tuition selections | Quick tuition plan chips: `Monthly`, `Quarterly`, `Annual` (`aria-label="Quick tuition plan selections"`) | `Monthly` active | Sets `#student-feePlan`; ordered strictly after Control 14 and Control 15. |

### 3.2 Explicitly Removed Web-Only Fields (Before Milestone 2 Live Vercel vs. Current Verified Web Build)

All 18 Web-only fields are **completely absent** from the rendered Create and Edit forms and absent from the compiled `dist/` bundle:

| Legacy Milestone 2 Web-Only Field | Live Vercel (Pre-Parity Build) | Current Verified Workspace & `dist/` | Backend Model & Existing Stored Data |
|---|---|---|---|
| Designation / Squad Role | Exposed | **Removed from UI** | Preserved untouched (`studentDesignation`) |
| Membership Status | Exposed | **Removed from UI** | Preserved untouched (`status`; archival/reactivation handled by `StudentArchiveDialog`) |
| Father's Name | Exposed | **Removed from UI** | Preserved untouched (`fatherName`) |
| Mother's Name | Exposed | **Removed from UI** | Preserved untouched (`motherName`) |
| Student Mobile | Exposed | **Removed from UI** | Preserved untouched (`studentMobile`) |
| Emergency Contact | Exposed | **Removed from UI** | Preserved untouched (`emergencyContact`) |
| Selected Plan Rate | Exposed | **Removed from UI** | Preserved untouched |
| Batch / Class | Exposed | **Removed from UI** | Preserved untouched (`batchClass`) |
| Training Type | Exposed | **Removed from UI** | Preserved untouched (`trainingType`) |
| Training Location | Exposed | **Removed from UI** | Preserved untouched (`trainingLocation`) |
| Training Address | Exposed | **Removed from UI** | Preserved untouched (`trainingAddress`) |
| Online Meeting Info | Exposed | **Removed from UI** | Preserved untouched (`onlineMeetingInfo`) |
| Residential Street Address | Exposed | **Removed from UI** | Preserved untouched (`address`) |
| Locality / Area | Exposed | **Removed from UI** | Preserved untouched (`locality`) |
| State | Exposed | **Removed from UI** | Preserved untouched (`state`) |
| Country | Exposed | **Removed from UI** | Preserved untouched (`country`) |
| Postal / PIN Code | Exposed | **Removed from UI** | Preserved untouched (`postalCode`) |
| Administrator Notes | Exposed | **Removed from UI** | Preserved untouched (`notes`) |

---

## 4. Create & Edit Parity and Legacy Data Preservation Confirmation

- **Create & Edit shared field rules:** Both modes render the exact same 3 Android sections (`Karateka Identity & Photo`, `Parent / Guardian & Emergency`, `Branch & Tuition Enrollment`) and the exact same 16 controls, with conditional `Assigned Dojo Branch` visibility governed identically by `selectableDojos.length > 1`.
- **Hidden legacy data preservation:**
  - `src/types/api.ts` (`CreateStudentRequest`, `UpdateStudentRequest`) and `src/services/httpsApiServiceProvider.ts` retain full API schema compatibility without removing any backend fields.
  - On Edit, `StudentFormDrawer.tsx` uses `buildStudentPatchPayload` (`src/utils/validation.ts:564–596`), which computes a **minimal diff-only `PATCH`** strictly across `ANDROID_STUDENT_VISIBLE_STRING_KEYS` (`dojoId`, `fullName`, `dateOfBirth`, `admissionDate`, `gender`, `currentBelt`, `parentGuardianName`, `parentGuardianMobile`, `email`, `trainingMode`, `feePlan`, `city`) plus `age` only when `dateOfBirth` changes to a new computed integer.
  - Unrendered legacy fields (`studentDesignation`, `fatherName`, `motherName`, `studentMobile`, `emergencyContact`, `batchClass`, `trainingType`, `trainingLocation`, `trainingAddress`, `onlineMeetingInfo`, `address`, `locality`, `state`, `country`, `postalCode`, `notes`, `status`, `leavingDate`, `leavingReason`) and server-managed fields (`rollNumber`, `photoUrl`, `managingDojoId`) are **never included** in Edit PATCH payloads and are never overwritten or cleared.

---

## 5. Actual Browser-Rendered Verification Results (Headless Chromium via `playwright-cli`)

Verification was executed in a real headless Chromium browser (`playwright-cli`) mounting the actual `StudentFormDrawer` component against an offline in-memory mock `DojoFlowDataService` (zero live API calls, zero production writes). The temporary local harness files were removed immediately after verification.

### Scenario A — Create Mode (Single Active Dojo)
- **Drawer title:** `"Register New Karateka"` — **PASS**
- **Rendered sections (in order):** `Karateka Identity & Photo`, `Parent / Guardian & Emergency`, `Branch & Tuition Enrollment` — **PASS**
- **Conditional `Assigned Dojo Branch` (`#student-dojoId`):** `hasDojoSelect: false` (not rendered with 1 active dojo) — **PASS**
- **Forbidden Web-only labels scan in rendered DOM `innerText`:** `foundForbidden: []` (0 of 18 found) — **PASS**
- **DOM order check (`#student-feePlan` → `#student-city` → Quick Tuition Plan chips):** `order14_15_16: true` — **PASS**
- **Default values observed in rendered inputs/radiogroups:**
  - `Student ID (Auto)`: `"Assigned automatically on save"` (`disabled: true`, `readOnly: true`)
  - `Age (from DOB)`: `"Auto"` (`disabled: true`, `readOnly: true`)
  - `Admission / Joining Date`: today's date (`2026-11-27`)
  - `Gender`: `Male` (`aria-checked="true"`), `Female`, `Other`
  - `Current Belt Rank`: `White (9th Kyu)` (`aria-checked="true"`) + all 7 remaining ranks
  - `Mobile (+91...) *`: `"+91 "`
  - `Training Mode`: `Dojo Regular` (`aria-checked="true"`), `Private 1-on-1`, `Online`
  - `Tuition Plan (e.g. Monthly)`: `"Monthly"`
  - `City`: `"Chennai"`
  - Quick tuition plan chips: `Monthly` (`aria-pressed="true"`), `Quarterly`, `Annual`
  — **PASS**
- **Validation checks executed in browser:**
  - Empty submit rendered inline errors: `["Student Full Name is required.", "Date of Birth is required (valid calendar date).", "Mobile number must be at least 8 characters."]` — **PASS**
  - Future DOB (`2099-01-01`) rendered error: `["Date of Birth cannot be in the future."]` — **PASS**
- **Live calculated Age & Quick Tuition chip:**
  - Entering DOB `2012-06-15` updated `#student-age-readonly` live to `"14 yrs"` — **PASS**
  - Clicking `Annual` chip updated `#student-feePlan` to `"Annual"` — **PASS**

### Scenario B — Create Mode (Multiple Active Dojos: 2 Branches)
- **Conditional `Assigned Dojo Branch` (`#student-dojoId`):** `hasDojoSelect: true`, label `"Assigned Dojo Branch"` — **PASS**
- **Rendered options:** `["Select a dojo branch...", "Adyar HQ — Adyar", "Anna Nagar Dojo — Anna Nagar"]`, default `"dojo-adyar"` — **PASS**

### Scenario C — Edit Mode (Multiple Active Dojos + Legacy Record Populated with All 18 Hidden Fields)
- **Drawer title:** `"Edit Karateka Profile"` — **PASS**
- **Portrait uploader:** `Student Portrait` / `Student Photo` rendered via `MediaUploader` — **PASS**
- **Read-only Student ID & Age:** `#student-id-readonly` = `"DF-2024-0042"` (`disabled: true`, `readOnly: true`), `#student-age-readonly` = `"14 yrs"` (`disabled: true`, `readOnly: true`) — **PASS**
- **Conditional `Assigned Dojo Branch`:** `hasDojoSelect: true`, value `"dojo-adyar"` — **PASS**
- **Forbidden Web-only labels scan in rendered DOM:** `foundForbidden: []` (0 of 18 found) — **PASS**
- **Populated legacy sentinel values scan in rendered DOM** (`LEGACY_SQUAD_CAPTAIN`, `LEGACY_FATHER_NAME`, `LEGACY_MOTHER_NAME`, `99999 11111`, `99999 22222`, `LEGACY_BATCH_EVENING_A`, `LEGACY_TRAINING_TYPE`, `LEGACY_TRAINING_LOC`, `LEGACY_TRAINING_ADDR`, `LEGACY_MEETING_LINK`, `LEGACY_STREET_ADDRESS_42`, `LEGACY_LOCALITY_BESANT`, `LEGACY_STATE_TN`, `LEGACY_COUNTRY_IN`, `600090`, `LEGACY_ADMIN_NOTE_CONFIDENTIAL`, `LEGACY_LEAVING_REASON`): `foundLegacyValues: []` (0 leaked into DOM) — **PASS**
- **Initial Save button state:** `saveDisabledInitially: true` (no changes yet) — **PASS**
- **Editing DOB (`2010-03-20`) and City (`Coimbatore`):**
  - `#student-age-readonly` recalculated live to `"16 yrs"` — **PASS**
  - Save button enabled (`saveEnabledAfterEdit: true`) — **PASS**

### Scenario D — Edit Mode (Single Active Dojo)
- **Drawer title:** `"Edit Karateka Profile"` — **PASS**
- **Conditional `Assigned Dojo Branch`:** `hasDojoSelect: false` (hidden with 1 active dojo) — **PASS**
- **Read-only Student ID:** `"DF-2024-0042"` — **PASS**

### Scenario E — Real Application Smoke Check (`http://127.0.0.1:3000/`)
- Main DojoFLOW Web Portal booted cleanly in headless Chromium (`title: "DojoFLOW Web — Martial Arts Dojo Administration"`, `hasRootContent: true`) — **PASS**

---

## 6. Create & Update Payload Inspection (Captured in Chromium)

### 6.1 Captured Create Payload (`createStudent`)
Submitted from Scenario A after filling Name, DOB `2012-06-15`, Guardian Name, Mobile `+91 98400 12345`, Email, and clicking `Annual`:

```json
{
  "dojoId": "dojo-adyar",
  "fullName": "Aarav Subramanian",
  "currentBelt": "White (9th Kyu)",
  "dateOfBirth": "15-06-2012",
  "gender": "Male",
  "parentGuardianMobile": "+91 98400 12345",
  "trainingMode": "DOJO",
  "status": "active",
  "age": 14,
  "admissionDate": "27-11-2026",
  "parentGuardianName": "Subramanian Iyer",
  "email": "aarav.parent@example.com",
  "feePlan": "Annual",
  "city": "Chennai"
}
```

- **Verified:** Contains ONLY Android-aligned fields + `status: "active"` and auto-calculated `age`. Zero hidden/legacy Web-only keys (`fatherName`, `motherName`, `studentDesignation`, `batchClass`, `address`, `notes`, etc.) and zero server-managed keys (`rollNumber`, `photoUrl`, `managingDojoId`).

### 6.2 Captured Update Payload (`updateStudent` — Diff-Only PATCH)
Submitted from Scenario C after modifying only DOB (`2010-03-20`) and City (`Coimbatore`) on a legacy student record populated with all 18 hidden fields:

```json
{
  "dateOfBirth": "20-03-2010",
  "city": "Coimbatore",
  "age": 16
}
```

- **Verified:** Strictly diff-only PATCH containing ONLY the 2 edited visible fields plus recalculated `age`. Zero unchanged fields, zero server-managed fields, and zero hidden legacy fields were sent, overwritten, or cleared.

---

## 7. TypeScript, Production Build & Bundle Verification

| Check | Result | Details |
|---|---|---|
| TypeScript (`tsc --noEmit`) | **PASS** | 0 errors |
| Production Build (`compile_applet` / Vite build) | **PASS** | Compiled cleanly into `dist/` |
| Compiled Bundle Label Scan (`src/components/modules/StudentFormDrawer.tsx` & `dist/`) | **PASS** | `ZERO_FORBIDDEN_LABELS_IN_STUDENT_FORM_AND_DIST` — none of the 18 removed Web-only labels appear anywhere in `StudentFormDrawer.tsx` or the fresh production bundle `dist/`. |

---

## 8. Release / Next-Step Note

The current workspace code and freshly compiled `dist/` bundle are verified in a real headless Chromium browser to have exact 16-control Android Student Form UI parity (Create & Edit), strict payload purity, and full preservation of hidden legacy backend fields. Because no deployment was performed during this task, **redeploying this verified workspace build to Vercel** is required for the live Vercel URL to reflect these changes.
