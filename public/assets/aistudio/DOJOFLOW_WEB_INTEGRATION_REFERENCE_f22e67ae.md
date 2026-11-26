# DojoFLOW Web Integration Reference

This reference is derived from the local API implementation in `functions/src/api/` and Android Firestore models in `app/src/main/java/com/example/model/Models.kt`. It describes the implementation as found; it is not a new API proposal. The API has been built and exercised locally against unit tests and the Firebase Emulator Suite according to the pre-deployment validation report. It has **not been deployed**, so the production URL, live App Check registration and live behavior remain unverified.

## 1. Firebase and API configuration

| Setting | Value | Status |
|---|---|---|
| Firebase project | `gen-lang-client-0221706828` | Source constant |
| Firestore database | `ai-studio-android-dojoflow-d0903231-2003-4050-88a7-03b149b3d3ad` | Explicitly selected by API Admin SDK |
| Firestore region | `asia-southeast1` | Owner verified in Firebase Console |
| Storage bucket | `gen-lang-client-0221706828.firebasestorage.app` | Source constant |
| Function region | `asia-southeast1` | Source declaration |

Expected production base URL after targeted deployment:

```text
https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi
```

This is the standard HTTPS URL implied by the function export and region, **not a confirmed live URL**. All paths below are appended to that base. API media `mediaUrl` values are relative paths beginning `/v1/...`; resolve them against the function origin/base carefully. Do not treat the returned path as a Firebase Storage URL.

The API source currently allows `https://dojoflow.cybeus.com`, `http://localhost:5173`, and `http://127.0.0.1:5173`. Additional origins are read from server environment variable `DOJOFLOW_ALLOWED_ORIGINS` (comma-separated). CORS is not authorization.

No React frontend source or frontend environment variable declarations exist in this repository. Suggested client setting (new frontend-side integration configuration, not an existing source variable):

```env
VITE_DOJOFLOW_API_BASE_URL=https://asia-southeast1-gen-lang-client-0221706828.cloudfunctions.net/dojoFlowApi
```

If the Studio frontend does Firebase Google sign-in using the Web SDK, it also needs the existing project's Web app config (API key, auth domain, project ID, app ID) obtained from Firebase Console. There is no separate account-registration flow. Exact names for those Firebase config variables depend on the Studio build setup and are not defined here.

Server variables used by the implementation:

| Variable | Behavior |
|---|---|
| `DOJOFLOW_ALLOWED_ORIGINS` | Optional comma-separated extra CORS origins |
| `DOJOFLOW_APPCHECK_ENFORCE` | App Check required only when exactly `true`; production default is not enforced |
| `DOJOFLOW_WEB_APP_ID` | Required to identify the registered Web app when enforcement is enabled; missing configuration yields `503 APPCHECK_NOT_CONFIGURED` |

App Check was intentionally left unenforced until the Web app/provider can be registered and validated. The client sends `X-Firebase-AppCheck` with a token issued by the Firebase Web App Check SDK when configured. The server verifies it. If enforcement is off, an absent token is accepted, but a supplied invalid token is rejected. App Check, CORS and Firebase Authentication do not replace role/resource authorization.

## 2. Authentication, roles and request conventions

Every protected request sends:

```http
Authorization: Bearer <Firebase ID token>
X-Firebase-AppCheck: <App Check token, when configured>
Content-Type: application/json
```

For `POST` collection creates, also send:

```http
Idempotency-Key: <16–128 printable ASCII characters>
```

The server verifies the Firebase ID token (including revocation check), then reloads the `users/{uid}` profile and organization document. Permitted exact role strings are `founder` and `top_sensei`. The profile must exist, have matching role and `orgId`, `status: "active"`, and not be revoked or disabled. Token `role` and `orgId` claims must match the active profile. For `founder`, `organisations/{orgId}.ownerUid` must equal the caller UID. `top_sensei` must have the matching active organization profile/claims and organization. Caller-supplied role or organization fields are not authority; the API derives organization and owner fields server-side and checks dojo, student, schedule, instructor and other resource relationships.

`shihan`, `sensei`, `student`, and `parent` are denied by this web API. They remain existing Android roles; no role is renamed or added by this API. A missing/disabled/revoked profile or revoked/expired/invalid credential is denied. Each mutating transaction rechecks active administrator state.

All API errors use:

```ts
export interface ApiErrorResponse {
  error: { code: string; message: string; requestId: string };
}
```

Known status/code mapping: `401 UNAUTHENTICATED`, `401 APPCHECK_REQUIRED`, `401 APPCHECK_INVALID`, `403 ACCESS_DENIED`, `404 NOT_FOUND`, `404 MEDIA_UNAVAILABLE`, `405 METHOD_NOT_ALLOWED`, `409 IDEMPOTENCY_KEY_REUSED`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `422 VALIDATION_ERROR`, `503 APPCHECK_NOT_CONFIGURED`, and generic `500 INTERNAL`. Error `requestId` is generated per request. Do not parse human messages for control flow; use status/code.

## 3. Endpoint inventory

All paths are relative to the API base URL. Except the media byte response, success responses are JSON. All listed endpoints require Firebase Authentication and administrator authorization. App Check follows the optional/enforced behavior above.

### Session, organization, dashboard and reports

| Method / path | Query/body | Success response |
|---|---|---|
| `GET /v1/session` | None | `{ uid, role, organisations: [{ id, name }] }` |
| `GET /v1/organizations` | None | `{ items: [{ id, name }] }` |
| `GET /v1/organizations/:orgId` | None | `{ item: Organization }` |
| `PATCH /v1/organizations/:orgId` | JSON fields from organization allowlist below | `{ item: Organization }` |
| `GET /v1/organizations/:orgId/dashboard` | None | `{ item: Dashboard }` |
| `GET /v1/organizations/:orgId/reports/:reportType` | `reportType`: `students`, `attendance`, `fees`, `grading`, `events`; optional `limit`, `cursor`, `dojoId` | `{ reportType, generatedAt, items, nextCursor }` |

Organization PATCH allowlist: `name`, `shortName`, `martialArtStyle`, `country`, `language`, `contactEmail`, `contactPhone`, `topSenseiName`, `address`, `city`, `state`, `website`, `description`, `dateOfEstablishment`, `affiliation`, `announcementGreeting`, `announcementClosing`, `defaultUniform`, `defaultItemsToBring`, `currency`. `id`, `ownerUid`, `orgId`, and timestamps are not client-writable. String/null/type/length validation applies. Organization response is the stored organization document with `id`.

Dashboard response shape:

```ts
export interface DashboardResponse {
  item: {
    generatedAt: string;
    counts: {
      dojos: number; students: number; instructors: number;
      attendance: number; payments: number; grading: number; tournaments: number;
    };
  };
}
```

Report items are the matching API resource records (see resource types below), with `{ reportType: string; generatedAt: string; items: ApiRecord[]; nextCursor: string | null }`. The source maps `fees` to `payments`, `grading` to `belt_promotions`, and `events` to `tournaments`. These are server-generated report/list results, not an analytics aggregation contract beyond the declared fields. Do not assume additional totals or charts.

### Resource collection and individual record routes

Resource route roots and backing Firestore collections:

| API resource | Firestore collection |
|---|---|
| `dojos` | `dojos` |
| `students` | `students` |
| `instructors` | `instructor_accounts` |
| `schedules` | `class_schedules` |
| `attendance` | `attendance_sessions` |
| `payments` | `payments` |
| `grading` | `belt_promotions` |
| `announcements` | `announcements` |
| `tournaments` | `tournaments` |

For each resource root `R = /v1/organizations/:orgId/<resource>`:

| Method / path | Operation | Body / response |
|---|---|---|
| `GET R` | List | Query below; `{ items: ApiRecord[]; nextCursor: string \| null }` |
| `POST R` | Create | Resource create allowlist; `{ item: ApiRecord; replayed: boolean }` (201 first commit, 200 replay) |
| `GET R/:id` | Read | `{ item: ApiRecord }` |
| `PATCH R/:id` | Update | Resource update allowlist; `{ item: ApiRecord }` |
| `DELETE R/:id` | Delete only where listed below | `{ deleted: true; id: string }` |

DELETE is implemented only for `dojos`, `students`, `schedules`, `announcements`, and `tournaments`. It deletes the addressed record only: no cascade behavior is implemented or promised. Instructor deletion is intentionally excluded. Attendance, payments, grading, organization, users, and instructor accounts do not have DELETE routes. Unsupported method/resource combinations return `405 METHOD_NOT_ALLOWED`.

List query parameters: `limit` (default 50, integer 1–100), `dojoId` (must belong to organization), `status` (one of `active`, `inactive`, `invited`, `disabled`, `revoked`, `upcoming`, `completed`), and `cursor` (opaque base64url document ID from `nextCursor`). Results are scoped to `orgId`, optionally dojo/status, ordered by Firestore document ID ascending. `nextCursor` is null when complete. Cursor must resolve to a record in the same organization and requested dojo. No search, sort selection, realtime listener, batch endpoint, or offset pagination is implemented.

### Exact create/update fields

The following are JSON field allowlists. Create bodies omit fields with defaults; required fields are marked. Update bodies are partial patches and must include at least one allowed field. Unknown fields, null values, wrong primitive types and overlong strings return `422 VALIDATION_ERROR`. API creates derive `orgId`, `ownerUid`, timestamps and actor fields on the server. Media URL fields and student `rollNumber` are server managed and must not be sent.

| Resource | Required create fields | Other create/update fields |
|---|---|---|
| `dojos` | `name: string` | `shortName`, `address`, `locality`, `city`, `cityCode`, `state`, `country`, `postalCode`, `contactNumber`, `email`, `assignedShihanUids: string[]`, `openingDate`, `status`, `monthlyFee`, `quarterlyFee`, `halfYearlyFee`, `annuallyFee`; `logoUrl` is server-managed. Defaults: city Chennai, state Tamil Nadu, country India, active, fees 500/1400/2700/5000. Status: active/inactive. |
| `students` | `dojoId: string`, `fullName: string`, `currentBelt: string` | `managingDojoId`, `gender`, `dateOfBirth`, `age`, `fatherName`, `motherName`, `parentGuardianName`, `parentGuardianMobile`, `studentMobile`, `email`, `address`, `locality`, `city`, `state`, `country`, `postalCode`, `admissionDate`, `trainingType`, `trainingMode`, `batchClass`, `trainingAddress`, `trainingLocation`, `onlineMeetingInfo`, `studentDesignation`, `emergencyContact`, `notes`, `feePlan`, `status`, `leavingDate`, `leavingReason`; `photoUrl` and `rollNumber` server-managed. Defaults: gender Male, age 0, country India, training type Regular Dojo Training, mode DOJO, belt White Belt, designation Karateka, fee plan Monthly, status active, other strings empty. `managingDojoId` if supplied must equal `dojoId`. Status active/inactive. |
| `instructors` | `fullName: string`, `email: string` | `emailLower`, `role`, `assignedDojoIds: string[]`, `permissions: Record<string, boolean>`, `status`, `notes`. Defaults role sensei, no assigned dojos, empty permissions, invited, empty notes. Role sensei/shihan; status invited/active/disabled/revoked. Email lowercased server-side. `createdByUid` server-generated; `linkedUid` is not writable. |
| `schedules` | `dojoId`, `title`, `startTime`, `endTime`: strings | `instructorUid`, `instructorName`, `description`, `startDate`, `daysOfWeek: string[]`, `recurrenceType`, `instructions`, `entriesJson`, `uniform`, `itemsToBring`, `specialNotice`, `announcementText`. Defaults: title Regular Karate Training, 18:00–19:30, Mon/Wed/Fri, recurrence Selected Weekdays, Android default instruction/uniform text; other strings empty. |
| `attendance` | `dojoId`, `date`: strings | `classId`, `sessionTime`, `title`, `instructorName`, `presentStudentIds`, `absentStudentIds`, `unmarkedStudentIds`: string arrays, `totalStudents`: integer. Defaults Regular Class, empty strings/lists, total 0. Lists unique/non-overlapping; maximum combined 450 students; every ID must belong to organization and dojo. `totalStudents` cannot be below present+absent count. |
| `payments` | `dojoId`, `studentId`: strings; `amount`: number > 0 | `studentName`, `paymentMethod`, `feePeriod`, `receiptNumber`, `paymentDate`, `notes`, `currency`. Defaults UPI, Monthly, INR, others empty; blank studentName is filled from linked student. Payment methods UPI/Cash/Bank Transfer/Cheque/Other; periods Monthly/Quarterly/Half-yearly/Annually; currencies INR/USD/EUR/GBP/AED/SGD/JPY. POST and PATCH are separate operations. |
| `grading` | `dojoId`, `studentId`: strings | `studentName`, `previousBelt`, `newBelt`, `promotionDate`, `examinerName`, `comments`, `certificateNumber`. Defaults White Belt → Yellow Belt; other strings empty. |
| `announcements` | `dojoId`, nonblank `message`: strings | `scheduleId`, `title`, `targetAudience`. Default audience Parents & Students; other strings empty. Schedule, if supplied, must belong to the same org and dojo. `publishedBy` is server-generated. |
| `tournaments` | `name`, `date`: strings | `dojoId`, `venue`, `organizer`, `registrationDeadline`, `description`, `status`; `posterUrl` server-managed. Defaults empty strings and upcoming. `dojoId` empty means organization-wide; status upcoming/completed. |

TypeScript payload examples:

```ts
export type Currency = "INR" | "USD" | "EUR" | "GBP" | "AED" | "SGD" | "JPY";
export type PaymentMethod = "UPI" | "Cash" | "Bank Transfer" | "Cheque" | "Other";
export type FeePeriod = "Monthly" | "Quarterly" | "Half-yearly" | "Annually";
export type AdminRole = "founder" | "top_sensei";

export interface CreateStudentRequest {
  dojoId: string; fullName: string; currentBelt: string;
  gender?: string; dateOfBirth?: string; age?: number;
  fatherName?: string; motherName?: string; parentGuardianName?: string;
  parentGuardianMobile?: string; studentMobile?: string; email?: string;
  address?: string; locality?: string; city?: string; state?: string;
  country?: string; postalCode?: string; admissionDate?: string;
  trainingType?: string; trainingMode?: string; batchClass?: string;
  trainingAddress?: string; trainingLocation?: string; onlineMeetingInfo?: string;
  studentDesignation?: string; emergencyContact?: string; notes?: string;
  feePlan?: string; status?: "active" | "inactive";
  leavingDate?: string; leavingReason?: string; managingDojoId?: string;
}
export interface CreatePaymentRequest {
  dojoId: string; studentId: string; amount: number;
  studentName?: string; paymentMethod?: PaymentMethod; feePeriod?: FeePeriod;
  receiptNumber?: string; paymentDate?: string; notes?: string; currency?: Currency;
}
export type UpdatePaymentRequest = Partial<Pick<CreatePaymentRequest,
  "paymentMethod" | "feePeriod" | "receiptNumber" | "paymentDate" | "notes" | "currency">>;
export interface CreateAttendanceRequest {
  dojoId: string; date: string; classId?: string; sessionTime?: string;
  title?: string; instructorName?: string; presentStudentIds?: string[];
  absentStudentIds?: string[]; unmarkedStudentIds?: string[]; totalStudents?: number;
}
export interface CreateTournamentRequest {
  name: string; date: string; dojoId?: string; venue?: string; organizer?: string;
  registrationDeadline?: string; description?: string; status?: "upcoming" | "completed";
}
export interface CreateInstructorRequest {
  fullName: string; email: string; role?: "sensei" | "shihan";
  assignedDojoIds?: string[]; permissions?: Record<string, boolean>;
  status?: "invited" | "active" | "disabled" | "revoked"; notes?: string;
}
```

General string limits are field-specific in `functions/src/api/schema.ts`; notable limits include name/fullName/title 150, shortName 50, address 300, description 500, notes 1000, message 5000, entriesJson 5000, email 200, and arrays max 500 entries with each string max 128. Numeric fields must be finite/nonnegative; age and totalStudents are integers; payment amount must be positive. Lists reject duplicate values. These are structural/type checks, not comprehensive date/email format validation. Most enum-like fields are stored as strings; only the statuses/payment enums explicitly described above are validated by the API.

### Common response types

```ts
export interface FirestoreTimestampJson { _seconds: number; _nanoseconds: number }
export interface ApiRecord {
  id: string; orgId: string; ownerUid?: string;
  createdAt?: FirestoreTimestampJson; updatedAt?: FirestoreTimestampJson;
  [field: string]: unknown;
}
export interface ItemResponse<T> { item: T }
export interface PageResponse<T> { items: T[]; nextCursor: string | null }
export interface CreateResponse<T> { item: T; replayed: boolean }
export interface DeleteResponse { deleted: true; id: string }
export interface SessionResponse {
  uid: string; role: AdminRole; organisations: { id: string; name: string }[];
}
```

Records are the existing Firestore document data plus document `id`; because legacy records may omit fields or contain historical extras, web models should make legacy optional fields tolerant. Firestore timestamps serialize as JSON timestamp objects; do not assume ISO strings for record timestamps. Dashboard/report `generatedAt` is a generated string.

## 4. Android Firestore models and relationship details

These are Android model fields (`@DocumentId` id is the document ID; `@ServerTimestamp` fields are nullable Firestore timestamps). Kotlin `String` maps to Firestore string, `Int`/`Double` to number, `Boolean` to boolean, `List<String>` to array, `Map<String, Boolean>` to map. UI/computed properties are not stored unless noted.

| Android model / collection | Stored fields and types |
|---|---|
| `UserProfile` / `users` | `uid,email,displayName,role,orgId,status,onboardingStatus`: strings; `assignedDojoIds`: string array; `permissions`: boolean map; `revoked`: boolean; `onboardingStep`: integer; `createdAt,updatedAt`: nullable timestamps. Defaults role founder, status active, onboarding completed, step 0. Source role strings: founder, top_sensei, shihan, sensei, student, parent. |
| `Organisation` / `organisations` | `ownerUid,name,shortName,martialArtStyle,country,language,contactEmail,contactPhone,topSenseiName,address,city,state,website,description,dateOfEstablishment,logoUrl,affiliation,announcementGreeting,announcementClosing,defaultUniform,defaultItemsToBring,currency`: strings; timestamps. Defaults include Shotokan Karate, India, English, INR, greeting/closing/default uniform/items text. |
| `Dojo` / `dojos` | `orgId,ownerUid,name,shortName,address,locality,city,cityCode,state,country,postalCode,contactNumber,email,openingDate,logoUrl,status`: strings; `assignedShihanUids`: string array; monthly/quarterly/halfYearly/annually fee fields: doubles; timestamps. Default city Chennai, state Tamil Nadu, country India, status active and fees 500/1400/2700/5000. |
| `Student` / `students` | `orgId,dojoId,managingDojoId,ownerUid,fullName,gender,dateOfBirth,photoUrl,fatherName,motherName,parentGuardianName,parentGuardianMobile,studentMobile,email,address,locality,city,state,country,postalCode,admissionDate,trainingType,trainingMode,batchClass,trainingAddress,trainingLocation,onlineMeetingInfo,currentBelt,studentDesignation,emergencyContact,notes,feePlan,rollNumber,status,leavingDate,leavingReason`: strings; `age`: integer; timestamps. `dojoId` is mandatory managing dojo; `managingDojoId` is explicit alias. |
| `InstructorAccount` / `instructor_accounts` | `orgId,ownerUid,fullName,email,emailLower,role,status,linkedUid,createdByUid,notes`: strings; `assignedDojoIds`: string array; `permissions`: boolean map; timestamps. role default sensei, status invited. |
| `ClassSchedule` / `class_schedules` | `orgId,dojoId,ownerUid,instructorUid,instructorName,title,description,startDate,startTime,endTime,recurrenceType,instructions,entriesJson,uniform,itemsToBring,specialNotice,announcementText`: strings; `daysOfWeek`: string array; timestamps. `entriesJson` is a serialized JSON string of `ScheduleEntry { dayOrDate:string, sessionTime:string, activity:string, isNoClass:boolean }[]`. |
| `AttendanceSession` / `attendance_sessions` | `orgId,dojoId,ownerUid,classId,date,sessionTime,title,instructorName`: strings; `presentStudentIds,absentStudentIds,unmarkedStudentIds`: string arrays; `totalStudents`: integer; timestamps. `presentCount`, `absentCount`, `unmarkedCount`, `attendanceRate` are computed, not stored. |
| `Payment` / `payments` | `orgId,dojoId,ownerUid,studentId,studentName,paymentMethod,feePeriod,receiptNumber,paymentDate,notes,recordedByUid,currency`: strings; `amount`: double; timestamps. |
| `BeltPromotion` / `belt_promotions` | `orgId,dojoId,ownerUid,studentId,studentName,previousBelt,newBelt,promotionDate,examinerName,comments,certificateNumber`: strings; timestamps. |
| `Announcement` / `announcements` | `orgId,dojoId,scheduleId,title,message,publishedBy,targetAudience`: strings; timestamps. |
| `Tournament` / `tournaments` | `orgId,dojoId,ownerUid,name,date,venue,organizer,registrationDeadline,description,posterUrl,status`: strings; timestamps. Android getters `title=name`, `eventDate=date`, `entryFee=500.0` are computed and not stored. |

`InstructorPermissions` exact boolean keys: `viewStudents`, `addStudents`, `editStudents`, `deleteStudents`, `viewAttendance`, `markAttendance`, `viewSchedules`, `manageSchedules`, `viewEvents`, `manageEvents`, `viewFees`, `manageFees`, `viewReports`, `manageBelts`. Android default Sensei permissions enable viewing students/attendance/schedules/events and marking attendance; mutation/report/fee/belt rights default false. These flags do not grant access to this admin web API.

Android stores most enum-like values as strings, not strict enums. Source comments/UI use student gender Male/Female/Other; training type Regular Dojo Training/Private Home Training/Online Training; training mode DOJO/PRIVATE/ONLINE; designation Shihan/Sempai/Kohai/Karateka; fee plan Monthly/Quarterly/Half-yearly/Annually; statuses active/inactive. Belt choices include White Belt, Yellow Belt, Orange Belt, Green Belt, Blue Belt, Purple Belt, Brown Belt, Black Belt (1st Dan), (2nd Dan), (3rd Dan+); source/UI also has historical labels such as “White (9th Kyu)”. The API does not enforce a belt enum or most of these strings. Preserve strings from records rather than normalizing them.

Relationships: every management record carries `orgId`; dojo-scoped records carry `dojoId`; students reference dojo; payments and grading reference student; schedules can reference instructor user UID; attendance contains student IDs and optional class ID; announcements can reference schedule; tournaments may be organization-wide (empty dojoId) or dojo-scoped. The API validates those links where implemented. Organization and dojo ownership fields are server-derived on writes. Do not infer a different membership scheme from UI display labels.

## 5. API DTO differences from Android models

- API creates accept only explicit allowlists, fill selected defaults, derive `orgId`/`ownerUid` and actor fields, and reject attempts to write server-managed fields.
- Student `rollNumber` is generated by API; `photoUrl` is set through media upload. Dojo `logoUrl`, tournament `posterUrl`, organization/dojo logos are media-managed. Responses expose proxy media URLs for student/dojo/tournament images rather than exposing the stored Firebase download URL in these resource fields.
- Instructor API DTO does not allow `linkedUid` or `createdByUid`; server assigns `createdByUid` on create. It accepts role/status and permission flags but does not provision an Authentication account via this route.
- Payment API create sets `recordedByUid`; update is intentionally restricted to payment method, period, receipt number, date, notes and currency. Amount, student, dojo, owner, organization and recorder cannot be changed.
- Announcements set `publishedBy` server-side. Organization/dojo IDs and timestamps are not client-writable.
- Android model types sometimes have stricter conceptual meaning than the API validation. For example, belt, gender and training fields remain strings. API validation is not a complete date parser or email verification layer.

## 6. Roll number and payment retry semantics

### Student roll numbers

Do not send `rollNumber`. For each new student, the API derives a branch prefix from dojo `cityCode` (or city) and dojo `shortName` (or name), then formats `<PREFIX>-<sequence padded to at least 3 digits>`. Example shape: `CH-ABC-001` (actual prefix depends on source fields). A named Firestore counter document at `counters/{orgId}_{dojoId}` is updated in the same Firestore transaction that creates the student. If no counter exists, the implementation bootstraps from existing owner/dojo student roll numbers, capped at sequence 5000. Idempotent retry returns the existing student and does not advance the sequence again. Counter document is internal API bookkeeping; it does not change the student document schema.

### Create idempotency, especially payments

All collection `POST` creates require the same `Idempotency-Key` on retries. The document ID is deterministic from organization, authenticated UID, resource route and key. The create and idempotency comparison are transaction-backed. A first successful create returns `201` and `replayed:false`; same key + equivalent payload returns `200` and `replayed:true` with the original item; same key with changed payload returns `409 IDEMPOTENCY_KEY_REUSED`. The web client must generate a high-entropy key per user-intended submission and persist/reuse it across network retries; never generate a new key just because the response timed out. The server compares normalized/allowlisted payload plus server-derived actor/ownership fields (timestamp fields are excluded). Payment amount/student/dojo are immutable after creation; use PATCH only for its listed editable receipt metadata. Android's existing direct Firestore payment behavior is preserved and is separate from this web API idempotency contract.

For network failure with unknown result: retry POST using the same key and body; GET/list after replay to reconcile. GET can be retried with bounded exponential backoff for network/5xx. On 401 refresh Firebase ID token once then retry; do not retry 403/404/409/422 without correcting state/input. PATCH and DELETE do not use the POST idempotency mechanism; if response is lost, read the individual record before repeating a non-idempotent delete. API does not expose `Retry-After`.

## 7. Media contract and Android compatibility

Upload route: `POST /v1/organizations/:orgId/media` as `multipart/form-data`. Parts:

| Part | Required | Values / meaning |
|---|---|---|
| `kind` | yes | `studentProfile`, `dojoEvent`, `organizationEvent`, `organizationLogo`, `dojoLogo` |
| `resourceId` | yes | Student/dojo/tournament ID as appropriate; for organization logo use organization ID |
| `dojoId` | conditional | Required for student profile, dojo event and dojo logo; must be authorized same-org dojo |
| `file` | yes | Image bytes |

Limit 5 MiB. Source validates detected content, accepts JPEG/PNG/WebP, decodes/validates image with Sharp, limits dimensions to 20 megapixels, then normalizes to JPEG. Extension/MIME text alone is not trusted. Server derives the object path from authenticated org plus validated resource/dojo IDs; client must not supply a Storage path. Response is `{ item: { kind, resourceId, mediaUrl } }`, where `mediaUrl` is API proxy path. Upload writes the corresponding existing model field and stores a Firebase download URL with a token for Android compatibility.

| kind | Existing Storage path | Firestore field |
|---|---|---|
| `studentProfile` | `organisations/{orgId}/dojos/{dojoId}/students/{studentId}/profile.jpg` | `students.photoUrl` |
| `dojoEvent` | `organisations/{orgId}/dojos/{dojoId}/events/{tournamentId}/featured.jpg` | `tournaments.posterUrl` |
| `organizationEvent` | `organisations/{orgId}/events/{tournamentId}/featured.jpg` | `tournaments.posterUrl` |
| `organizationLogo` | `organisations/{orgId}/logo/crest.jpg` | organization `logoUrl` |
| `dojoLogo` | `organisations/{orgId}/dojos/{dojoId}/logo/crest.jpg` | `dojos.logoUrl` |

Read route: `GET /v1/organizations/:orgId/media/:kind/:resourceId`; returns JPEG bytes with `Content-Type: image/jpeg`, `X-Content-Type-Options: nosniff`, and private short caching (`max-age=60`). The server checks organization/resource relationship. Resource API responses substitute proxy paths for `students.photoUrl`, `dojos.logoUrl` and `tournaments.posterUrl` when a stored URL exists.

Existing Firebase download URLs are recognized only for the configured Firebase Storage host/bucket and expected organization path, then served through the authenticated proxy. For new uploads the stored Firebase download URL retains its download token so existing Android image loading continues to work without rewriting historical records. **Bearer URL limitation:** Firebase download-token URLs are bearer links; anyone who obtains one can retrieve its object without app role authorization until its token is revoked. The proxy path is authenticated/authorized, but legacy Android compatibility URLs are not. Do not expose those token URLs unnecessarily. Local emulator tests covered all five media kinds and download URL compatibility; production bucket access and current deployed rule behavior are not proven by emulator tests.

## 8. Dashboard and report structures

Dashboard is only counts returned by the implemented API: dojo, student, instructor, attendance, payment, grading and tournament counts plus generated time. It does not currently define revenue totals, attendance percentages, belt distributions, date filters or chart series. Reports return rows for the five report types and cursor pagination; they should be presented using underlying record fields. Do not create frontend assumptions about unimplemented aggregates.

```ts
export type ReportType = "students" | "attendance" | "fees" | "grading" | "events";
export interface ReportResponse<T extends ApiRecord = ApiRecord> {
  reportType: ReportType; generatedAt: string; items: T[];
  nextCursor: string | null;
}
```

## 9. Supported, unsupported and intentionally excluded

**Implemented:** session/admin organization discovery; organization read/update; dashboard counts; five report types; list/create/read/update resources for all nine resources; record deletion only for dojo, student, schedule, announcement, tournament; media upload/proxy read; organization/dojo relationship checks; transaction-backed create idempotency; student roll-number counter; token and optional App Check verification.

**Intentionally excluded:** instructor deletion; deleting attendance/payment/grading; cascading deletion; user provisioning, invitation email delivery or linked Firebase Auth account creation; web direct Firestore/Storage management writes; separate web user database/credentials; Android role dashboards on web.

**Not implemented by these routes:** arbitrary search, bulk import, CSV export, selectable sort, realtime subscriptions, generic custom reports, payment delete/amount edit, direct uploads with caller-chosen Storage paths, report totals/charts beyond dashboard counts. Do not infer a DELETE merely because the Android model can be removed in some other UI or direct Firestore path.

## 10. Loading, pagination, errors and client behavior

Use ordinary authenticated `fetch`; no realtime listeners are part of this API. Load dashboard/session first, then request only needed pages. Keep `limit` within 1–100 and pass `nextCursor` as `cursor` to fetch subsequent pages. UI should distinguish initial loading, empty result, page loading, access denied (403), expired/invalid sign-in (401), validation (422), conflict (409), and transient network/server errors. Preserve request ID for support logs. Avoid automatic retries for validation/authorization errors. For writes, disable the submit control while pending and retain idempotency key/body on uncertain outcome. Do not treat CORS errors as permission decisions.

## 11. Verification status and limitations

| Item | Status |
|---|---|
| TypeScript build/lint under Node.js 22 | Passed in local pre-deployment validation |
| Unit tests | 18 passed in local report |
| Emulator auth, named Firestore, transactions, Storage | Passed in local emulator validation |
| Admin role allow/deny, cross-organization and invalid/revoked/disabled credentials | Covered by local tests per validation report |
| Resource route methods, reports/dashboard, media kinds, payment duplicate and roll-number retries | Covered by local tests per validation report |
| Live deployed API URL and production behavior | Not verified; API has not been deployed |
| Web App Check registration/provider | Not yet registered/verified; enforcement remains off |
| Frontend direct Firebase access | No React source is present in this repository; Studio frontend must be checked to confirm it uses API only |
| Production Storage rules and preexisting object edge cases | Not changed; emulator coverage does not establish current production rule behavior |

This integration document is guidance for wiring the Studio frontend to the implemented contract. It is not evidence that the separate Studio project has already been configured or that production resources are ready.

## 12. Source references

- API routes, response envelopes, list behavior, dashboard/report handling: `functions/src/api/index.ts`
- Resource allowlists, required fields, defaults, type checks and roll-number formatting: `functions/src/api/schema.ts`
- Firebase project/database/bucket constants, identity/role/App Check checks: `functions/src/api/security.ts`
- Upload validation, object path derivation, URL parsing and proxy reads: `functions/src/api/media.ts`
- Transaction-backed idempotent create comparison: `functions/src/api/idempotency.ts`
- Android Firestore models and field defaults: `app/src/main/java/com/example/model/Models.kt`
- Existing Android repository behavior for payments/student roll numbers and media call sites should be checked alongside this model file when changing those workflows; this reference reports the API contract and model shapes, not a promise that every historical Android write used the API.
