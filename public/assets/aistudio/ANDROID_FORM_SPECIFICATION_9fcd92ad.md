# DojoFLOW Android Form Specification

**Authority:** the current Android Kotlin/Jetpack Compose source in this workspace. This document describes visible UI controls and traces their state/save behavior to Android models and repository code. A field marked `internal` is not visible in that form. No Web fields or recommendations have been added.

## Scope and counting

The inventory covers record-creation/edit forms, onboarding, management settings, operational forms, and workflow forms that create schedules/notices. Search/filter controls and destructive confirmation dialogs are not counted as forms unless they submit record data. A “field count” counts distinct visible input/control values; repeated rows are described as variable. Display-only values are identified separately.

## 1. Organisation onboarding and organisation editing

### 1.1 New academy onboarding wizard — 13 base controls, plus 3 per added branch

**Screen/form:** `OnboardingScreen` / `OnboardingStepOrganisation`, `OnboardingStepFirstDojo`, `OnboardingStepStructure`, `OnboardingStepReview`.

**Section/step order:** Welcome (no data) → Academy Identity → First Training Dojo → Academy Structure → Review your academy.

| UI order / label | State → model / key | Control / default | Required / validation / conditions |
|---|---|---|---|
| Academy / Organisation Name * | `orgName` → `Organisation.name` / `name` | Text; blank | Required; trimmed nonblank before continue/create. |
| Short code / Custom Short Name | `orgShortName` → `Organisation.shortName` / `shortName` | Auto-derived text, shown after a name is entered; editor revealed by **Edit code** | Optional; generated from academy name (up to 6 chars); edited value uppercased, max 12 chars. |
| Head Instructor / Shihan Name * | `topSenseiName` → `Organisation.topSenseiName` / `topSenseiName`; `UserProfile.displayName` | Text; initialized from signed-in display name if available | Required; trimmed nonblank. |
| Academy Logo | `orgLogoLocalPath` → organisation logo upload / `logoUrl` | Image picker; optional; initials used if skipped | Photo picker and remove action; image is copied/compressed into draft storage, uploaded after organisation/dojo records are saved. |
| Dojo / Branch Name * | `firstDojoName` → `Dojo.name` / `name` | Text; blank | Required; nonblank. |
| Country | `firstDojoCountry` → `Dojo.country` / `country` and `Organisation.country` | Editable exposed dropdown; default `India` | Options: India, Singapore, Malaysia, United Arab Emirates, United Kingdom, United States, Japan, Australia, Canada. For India state selection changes to state dropdown, otherwise free text. |
| State * (India) / State / Province (other country) | `firstDojoState` → `Dojo.state` / `state` | India: dropdown; other country: text | India options: Andhra Pradesh, Assam, Bihar, Chandigarh, Chhattisgarh, Delhi, Goa, Gujarat, Haryana, Himachal Pradesh, Jammu & Kashmir, Jharkhand, Karnataka, Kerala, Madhya Pradesh, Maharashtra, Odisha, Puducherry, Punjab, Rajasthan, Tamil Nadu, Telangana, Uttar Pradesh, Uttarakhand, West Bengal. UI label has `*`; wizard validation does not explicitly test state, but it does test city. |
| City * | `firstDojoCity` → `Dojo.city` / `city` | Text; default `Chennai` | Required; nonblank. The state suggestion map contains: Tamil Nadu: Chennai, Coimbatore, Madurai, Tiruchirappalli, Salem, Tirunelveli, Vellore; Karnataka: Bengaluru, Mysuru, Mangaluru, Hubballi, Belagavi; Maharashtra: Mumbai, Pune, Nagpur, Thane, Nashik; Kerala: Kochi, Thiruvananthapuram, Kozhikode, Thrissur; Telangana: Hyderabad, Warangal, Nizamabad; Andhra Pradesh: Visakhapatnam, Vijayawada, Guntur, Tirupati; Delhi: New Delhi, Delhi; Gujarat: Ahmedabad, Surat, Vadodara, Rajkot; West Bengal: Kolkata, Howrah, Siliguri, Durgapur; Rajasthan: Jaipur, Jodhpur, Udaipur, Kota; Uttar Pradesh: Lucknow, Noida, Ghaziabad, Kanpur, Varanasi; Haryana: Gurugram, Faridabad, Chandigarh, Panipat; Punjab: Ludhiana, Amritsar, Jalandhar, Patiala; Madhya Pradesh: Indore, Bhopal, Gwalior, Jabalpur; Puducherry: Puducherry, Karaikal; Goa: Panaji, Margao, Vasco da Gama. At most five suggestion chips are surfaced; the text field remains editable. |
| Locality / Area (Optional) | `firstDojoLocality` → `Dojo.locality` / `locality` | Text; blank | Optional. |
| City Code | `firstDojoCityCode` → `Dojo.cityCode` / `cityCode` | Conditional text under **Customize**; auto-derived placeholder | Optional; uppercased, max 4 chars. |
| Dojo Code | `firstDojoShortName` → `Dojo.shortName` / `shortName` | Conditional text under **Customize**; auto-derived placeholder | Optional; uppercased, max 8 chars. |
| Do you manage multiple dojos / branches? Yes / No | `hasMultipleBranches` → controls extra Dojo creation | Two-option selector; default false/No | Selecting Yes reveals add-branch subform; No hides it. |
| Do you conduct private classes? Yes / No | `conductsPrivateClasses` → onboarding draft only | Two-option selector; default false/No | Stored in the local onboarding draft/review; not written into Organisation or Dojo model by `finalizeOnboarding`. |

**Conditional extra-branch subform (3 controls per draft):** `Branch Name *` → `PendingDojoDraft.name`; `City *` → `.city` (defaults to primary city; suggestions follow the selected state); `Locality` → `.locality` (optional). “Add Branch” appends another draft; each branch is saved with inherited default country/state and derived short/city code; the extra-branch editor shown here does not expose the other Dojo registration fields. 

**Review screen:** display-only cards for Academy Identity, First Training Dojo and Academy Structure, with Edit actions returning to those steps. Displays `Head Instructor`, `Dojo Name`, `Location`, `Student ID Prefix`, `Branches`, and `Private Classes`; these are not additional inputs.

**Internal/not displayed:** `martialArtStyle` is fixed to `Shotokan Karate` in onboarding; `firstDojoAddress`, `firstDojoPostalCode`, and first-dojo local logo path are held in state/draft but this step UI does not render editable controls for them. First Dojo address is assembled from city/state/country for the Organisation address. `ownerUid`, `orgId`, role, assigned dojo IDs, onboarding status/step and timestamps are generated internally. Organisation contact email is copied from signed-in Firebase user. Profile role is created as `founder`.

**Save:** `finalizeOnboarding()` guards against duplicate submissions, saves/updates Organisation, saves first and optional extra Dojos, saves active founder UserProfile, refreshes claims best-effort, then uploads selected logos best-effort. If logo upload fails, onboarding can still complete. Source: [OnboardingScreen.kt](app/src/main/java/com/example/ui/OnboardingScreen.kt), [OnboardingSteps.kt](app/src/main/java/com/example/ui/OnboardingSteps.kt).

### 1.2 Edit Organisation dialog — 16 controls

**Form:** `EditOrganisationDialog`; opened from Settings “Organisation Profile”. Sections, in order: **Academy Identity & Leadership** → **Location & Contact Details** → **Operational Currency** → logo panel (logo panel precedes identity in the dialog).

| UI order / label | Property → key | Type/default | Required / behavior |
|---|---|---|---|
| Organisation Logo | `pendingLogo`, `existingLogoUrl` → `logoUrl` | Image picker/current preview | Optional; compressed JPEG; preserves existing URL absent replacement. |
| Organisation / Academy Name * | `name` → `name` | Text; existing value | Required trimmed nonblank. |
| Short Code | `shortName` → `shortName` | Text; existing value | Optional. |
| Martial Art Style | `martialArtStyle` → `martialArtStyle` | Text; existing value | Optional. |
| Head Shihan / Master Name | `topSenseiName` → `topSenseiName` | Text | Optional. |
| Affiliation | `affiliation` → `affiliation` | Text | Optional. |
| Est. Year | `dateOfEstablishment` → `dateOfEstablishment` | Text | Optional; no year-format validation in this dialog. |
| Organisation Description | `description` → `description` | Multiline text | Optional. |
| Street Address | `address` → `address` | Text, up to 2 lines | Optional. |
| City | `city` → `city` | Text | Optional. |
| State | `state` → `state` | Text | Optional. |
| Country | `country` → `country` | Text | Optional. |
| Phone Number | `contactPhone` → `contactPhone` | Phone-like text | Optional; no format check here. |
| Email | `contactEmail` → `contactEmail` | Email-keyboard text | Optional; no format check here. |
| Website | `website` → `website` | Text; placeholder `https://youracademy.org` | Optional; if nonblank must start http:// or https://, or contain a dot. |
| Operational Currency | `currency` → `currency` | Seven chips: INR (₹), USD ($), GBP (£), EUR (€), AED, SGD (S$), AUD (A$) | One selected; default existing currency or INR. |

Save requires name; trims fields; website check above. Save callback receives updated `Organisation` and optional compressed logo; upload progress/error is shown. This dialog exposes **AUD**, unlike the Settings currency picker and `SupportedCurrencies` list. Source: [EditOrganisationDialog.kt](app/src/main/java/com/example/ui/components/EditOrganisationDialog.kt).

### 1.3 WhatsApp Announcement Template Settings — 5 controls

**Form:** `SettingsScreen` → “WhatsApp Template Settings”. Display order: `Affiliation Line` (`affiliation`), `Greeting Line` (`announcementGreeting`), `Default Uniform` (`defaultUniform`), `Default Items to Bring` (`defaultItemsToBring`), `Closing Sign-off` (`announcementClosing`). All are text inputs, prefilled from Organisation with local fallbacks (`Member of World JKA Karate Association (WJKA)`, `Dear parents & students,`, `Full Gi with respective belts`, `Water bottle, Karate diary`, `Thank you,`). No required-field validation shown. Save copies these five values into Organisation and persists. Source: [SettingsScreen.kt](app/src/main/java/com/example/ui/screens/SettingsScreen.kt).

## 2. Dojo forms

### 2.1 Establish/Edit Dojo Branch dialog — 13 controls

**Form:** `SettingsScreen.AddDojoDialog(existingDojo?)`; titles **Establish New Dojo Branch** / **Edit Dojo Branch**. Sections and order: Dojo Brand Logo → Branch Identity → Facility & Location → Contact Information → Standard Fee Structure → Branch Status.

| UI order / label | Property → key | Type/default | Required / validation / conditional |
|---|---|---|---|
| Dojo logo | `pendingLogo`, `currentLogoUrl` → `logoUrl` | Image picker/preview | Optional. |
| Branch Full Name * | `name` → `name` | Text | Required; trimmed nonblank; duplicate name among other Dojos blocks save. |
| Code * | `shortName` → `shortName` | Text, uppercased | Required; nonblank; duplicate code among other Dojos blocks save. |
| Head Instructor | `headInstructor` → first `assignedShihanUids[]` | Text input | Optional; this text value is saved as the first `assignedShihanUids[]` entry if nonblank. It is not an account selector, even though the destination property is UID-named. |
| Facility / Building Address | `address` → `address` | Text | Optional. |
| Locality / Area * | `locality` → `locality` | Text | Required; trimmed nonblank. |
| PIN Code | `postalCode` → `postalCode` | Numeric-keyboard text; max 10 characters | Optional. |
| City | `city` → `city` | Text; new default Chennai | Optional. |
| State | `state` → `state` | Text; new default Tamil Nadu | Optional. |
| Contact Phone | `contactNumber` → `contactNumber` | Phone-keyboard text | Optional. |
| Branch Email | `email` → `email` | Email-keyboard text | Optional. |
| Monthly Fee (₹) | `monthlyFeeStr` → `monthlyFee` | Numeric-keyboard text; new default 500 | Optional; parse failure falls back to 500. |
| Quarterly Fee (₹) | `quarterlyFeeStr` → `quarterlyFee` | Numeric-keyboard text; new default 1400 | Optional; parse failure falls back to 1400. |

The edit form only exposes monthly and quarterly fee inputs; half-yearly/annual fee properties are retained from the existing Dojo. Status is not an input: new Dojo defaults active; edit preserves existing status. Dojo `orgId` is supplied by parent; `ownerUid`, `id`, timestamps are managed by save path. Source: [SettingsScreen.kt](app/src/main/java/com/example/ui/screens/SettingsScreen.kt).

### 2.2 AddBranchScreen — alternate branch form — 13 controls

Screen `AddBranchScreen` uses sections **Branch Identity** → **Facility & Location** → **Contact Information** → **Standard Fee Structure** → **Administration**. It provides the same record concept through a full screen: logo picker; `Branch Full Name *`; `Branch Code *`; `Assigned Shihan / Sensei`; `Facility / Building Address`; `Locality / Area *`; `PIN Code`; `City`; `State`; `Phone`; `Email`; `Monthly Fee (₹)`; `Quarterly Fee (₹)`. Name/code/locality required; duplicate name/code checked. Code uppercased and limited to 8 chars; PIN max 10. New fees default 500 and 1400. Status is displayed as `ACTIVE`, not editable. Save creates `Dojo` under supplied org, with assigned head written to `assignedShihanUids`. Source: [AddBranchScreen.kt](app/src/main/java/com/example/ui/screens/AddBranchScreen.kt).

## 3. Student registration and editing

### 3.1 Register/Edit Karateka — 16 displayed controls (including two Student ID/Age read-only values and two controls bound to feePlan)

**Form:** `StudentsScreen.StitchStudentRegistrationDialog`; title **Register New Karateka** / **Edit Karateka Profile**. Sections: **Karateka Identity & Photo** → **Parent / Guardian & Emergency** → **Branch & Tuition Enrollment**.

| UI order / label | State → Android model property / Firestore key | Type/default | Required / validation / conditional |
|---|---|---|---|
| Student portrait | `pendingImage`, `photoUrl` → `photoUrl` | Camera/photo picker, crop dialog | Optional; crop/normalize flow; upload progress and retry. |
| Student Full Name * | `fullName` → `fullName` | Text | Required; trimmed nonblank. |
| Date of Birth * | `dob` → `dateOfBirth` | Date picker, `DD-MM-YYYY` | New student requires a parseable DOB and rejects future DOB. Edit can leave blank only for legacy record with existing `age > 0`; nonblank DOB must not be future. |
| Student ID (Auto) / Student ID | `displayedStudentId` → `rollNumber` (display only) | Disabled/read-only | New ID is previewed and assigned by save/counter flow; edit displays permanent existing ID. |
| Age (from DOB) | `computedAge` → `age` | Disabled/read-only calculated value | Calculated from DOB; legacy age shown if DOB blank; otherwise `Auto`. |
| Admission / Joining Date | `admissionDate` → `admissionDate` | Date picker, clearable; new default today | Optional; future dates allowed. |
| Gender: | `gender` → `gender` | Chips: `Male`, `Female`, `Other`; default Male | One selected. |
| Current Belt Rank: | `currentBelt` → `currentBelt` | Chips: `White (9th Kyu)`, `Yellow (8th Kyu)`, `Orange`, `Green`, `Blue`, `Purple`, `Brown`, `Black`; default `White (9th Kyu)` | One selected. |
| Parent / Guardian Full Name | `guardianName` → `parentGuardianName` | Text | Optional. |
| Mobile (+91...) * | `guardianPhone` → `parentGuardianMobile` | Phone-keyboard text; default `+91 ` | Required; trimmed length at least 8. |
| Email | `guardianEmail` → `email` | Email-keyboard text | Optional. |
| Assigned Dojo Branch | `responsibleDojoId` → `dojoId` and `managingDojoId` | Dropdown only when more than one Dojo | Options are available Dojos, displayed as name and locality (fallback city). With one Dojo, ID is assigned internally and no selector is displayed. |
| Training Mode: | `trainingMode` → `trainingMode` | Chips: `Dojo Regular` (`DOJO`), `Private 1-on-1` (`PRIVATE`), `Online` (`ONLINE`); default DOJO | One selected. |
| Tuition Plan (e.g. Monthly) | `feePlan` → `feePlan` | Editable text; default Monthly | Optional; no form-level enum validation. |
| City | `city` → `city` | Text; default Chennai | Optional. |
| Quick tuition plan chips | same `feePlan` | Chips `Monthly`, `Quarterly`, `Annual` | Sets the same property as text input; `Annual` differs from model/API’s `Annually`. |

**Save/update:** saves only visible/editable subset plus unchanged internal values. New record has blank rollNumber for repository-generated ID, `status=active`; edit retains current `status` and rollNumber. Photo uses separate upload callback. Required validation is full name, guardian phone, and valid DOB rule. Source: [StudentsScreen.kt](app/src/main/java/com/example/ui/screens/StudentsScreen.kt).

**Stored internally but not displayed/editable in this form:** `orgId`, `ownerUid`, `address`, `locality`, `postalCode`, `notes` (state exists as `medicalNotes` but no visible input), `trainingMode` is visible, but `trainingType`, `trainingAddress`, `trainingLocation`, `onlineMeetingInfo`, `studentDesignation`, `fatherName`, `motherName`, `studentMobile`, `emergencyContact`, `leavingDate`, `leavingReason`, `createdAt`, `updatedAt` are not form controls. Existing address/locality/postal/notes values are initialized from the edited Student and preserved when save copies the model; new records use defaults. `photoUrl`, `rollNumber`, `dojoId`, managingDojoId and age are saved/generated as described.

### 3.2 Bulk Student Import wizard

**Form:** `BulkStudentImportDialog`, stepwise CSV selection → preview/validation → import confirmation/results. Visible inputs are CSV file picker and `Include Possible Duplicates` switch; rows show parsed fields rather than editable form inputs. Status buckets shown are `Ready`, `Duplicates`, and `Invalid`; import confirmation controls inclusion of flagged duplicates. The field mapping/validation is implemented in `StudentCsvImportUtil` and repository import path, not by individual form text inputs. Imported students are built with defaults (notably Monthly, active); CSV-supplied rollNumber is ignored and generated by Android repository. Photo URLs may be fetched/imported via importer pathway. Source: [BulkStudentImportDialog.kt](app/src/main/java/com/example/ui/components/BulkStudentImportDialog.kt), [StudentCsvImportUtil.kt](app/src/main/java/com/example/util/StudentCsvImportUtil.kt), [DojoRepository.kt](app/src/main/java/com/example/data/DojoRepository.kt).

## 4. Events and tournaments

### 4.1 Announce Tournament / Edit Championship Event — 7 controls

**Form:** `TournamentsScreen`; section order: poster preview/picker → text/date fields. Form title **Announce Tournament** on create, **Edit Championship Event** on edit.

| UI order / label | Property / key | Type/default | Required / behavior |
|---|---|---|---|
| Poster image | `pendingPoster`, `posterUrl` → `posterUrl` | Image picker/preview | Optional; compressed upload with progress, cancel/retry. |
| Championship / Tournament Title * | `name` (`title` alias in screen) → `name` | Text | Required nonblank. |
| Event Date * | `date` → `date` | Date picker, DD-MM-YYYY | Required, future dates allowed. |
| Venue / Stadium Address * | `venue` → `venue` | Text | Required nonblank. |
| Organizing Body | `organizer` → `organizer` | Text; defaults to Organisation name | Optional. |
| Registration Deadline | `registrationDeadline` → `registrationDeadline` | Clearable date picker | Optional; future dates allowed. |
| Details, Kata/Kumite Categories & Age Groups | `description` → `description` | Multiline text | Optional. |

The active Dojo/Organisation context is not an input; `orgId` and selected scope are supplied internally. New record status defaults `upcoming`; edit preserves existing status. Save requires title/date/venue; no registration-deadline-after-event validation is present. Source: [TournamentsScreen.kt](app/src/main/java/com/example/ui/screens/TournamentsScreen.kt).

## 5. Classes and schedules

### 5.1 Create/Edit Class Schedule — fixed controls plus batch repeater

**Form:** `SchedulesScreen` → **Create Class Schedule** / **Edit Class Schedule**. The form edits one schedule on edit, but creates one schedule per batch on create.

| UI order / label | State → model/key | Type/default | Required / condition |
|---|---|---|---|
| Class / Program Name * (e.g. Kata & Kumite) | `className` → `ClassSchedule.title` | Text; blank | Required trimmed nonblank. |
| Sensei / Instructor Name * | `instructorName` → `instructorName` | Text; defaults Organisation `topSenseiName` | UI label has `*`; `canSaveSchedule` does not check this field for nonblank. |
| Start Date * / Session Date * | `classDate` → `startDate` | Date picker; selected calendar date or today; future allowed | Required nonblank. Label changes to Session Date for one-time. |
| Batches / Sessions (Sat & Sun Supported) * / Session Timing * | `batchSlots[]` → `startTime`, `endTime`, derived batch title/entries | Time picker per batch; new batch begins blank | At least one batch; each start/end must parse and end must be later than start. Edit exposes one timing only. |
| Batch Label (optional, e.g. Morning Kata / Sunday Evening) | `batchLabel` → title suffix | Text; only when creating and there is more than one batch | Optional. |
| Weekend Day: Sat / Sun / Sat & Sun | `dayScope` → `daysOfWeek` | Conditional chips shown for weekend sessions or selected weekend days | Per-batch scope; adds required day to selected weekdays. |
| Training Venue / Hall | `venue` → `ClassSchedule.description` (computed alias `venue`) | Text; defaults selected Dojo name or `Honbu Dojo` | Optional. |
| Session Frequency: Regular / Weekends / One-time | `trainingType` → `recurrenceType` | Segmented chips; default `Regular Dojo Training` | Regular uses selected weekdays; Weekends selects Sat/Sun; One-time clears repeat days and uses date’s weekday. |
| Weekday selection | `selectedDays` → `daysOfWeek` | Mon–Sun selectable chips; initial selected date weekday | Hidden/irrelevant for one-time; non-one-time requires at least one day. |

Create controls add/remove multiple batches, including explicit **Saturday Batch** and **Sunday Batch**. New schedules are saved once per batch; generated titles append batch label or inferred Morning/Evening/Batch sequence. Edit saves one item preserving other existing model fields. Internal `orgId`, `dojoId`, owner and timestamps are derived. Source: [SchedulesScreen.kt](app/src/main/java/com/example/ui/screens/SchedulesScreen.kt), model [Models.kt](app/src/main/java/com/example/model/Models.kt).

### 5.2 Weekly Schedule Builder — 3 header controls plus one or more sessions

**Form:** `WeeklyScheduleBuilderDialog`. Fields: `Weekly Schedule Title *` (`weeklyTitle`), `From Date *` (`periodStart`), `To Date *` (`periodEnd`). Date preset chips: `Fri–Sun`, `This Week`, `Next Week`. A repeatable Sessions list is edited using Weekly Session Editor below. Existing saved schedule rows can be removed; save passes group metadata, schedules, removed IDs, and optional open-share flag to callback. Required validation for title/date is in the builder logic. Source: [WeeklyScheduleDialogs.kt](app/src/main/java/com/example/ui/components/WeeklyScheduleDialogs.kt).

### 5.3 Weekly Session Editor — 6 visible fields; one internal field

**Form:** **Add Training Session** / **Edit Session**; order: Session Day/Date → Session Timing → Activity → Instructor → Venue.

| Label | Draft property / stored schedule property | Type/default / rule |
|---|---|---|
| Session Day / Date * | `date` → startDate/entries | Date picker; default builder/session date; required valid date. |
| Start Time * | `startTime` | Time picker or typed time; required valid. |
| End Time * | `endTime` | Time picker or typed time; required and later than start. |
| Class Type / Activity * | `activityTitle` | Text; quick suggestions: `Special Class`, `Nunchakku & Kata`, `Silambam`, `Kata & Kumite`, `Regular Karate`; required nonblank. |
| Sensei / Instructor | `instructorName` | Text; defaults to group/Organisation instructor. |
| Training Venue / Hall | `venue` | Text; defaults to selected Dojo/Dojo name. |

`instructions` exists in draft state and is passed into `DraftWeeklySession`, but no visible input for it appears in this editor. Source: [WeeklyScheduleDialogs.kt](app/src/main/java/com/example/ui/components/WeeklyScheduleDialogs.kt).

### 5.4 Publish Class Notice — 2 fields

**Form:** `SchedulesScreen` → **Publish Class Notice**. `Notice Subject *` (`title`) and `Announcement Message *` (`message`), both text (message multiline, example displayed). Subject defaults to `Class Notice - {selected dojo shortName/name}`. Both must be nonblank. Dojo/schedule association, author and publish time are internal. Save publishes through announcement callback. Source: [SchedulesScreen.kt](app/src/main/java/com/example/ui/screens/SchedulesScreen.kt).

### 5.5 Share Weekly Schedule copy form — 5 controls, not a record editor

`WeeklyScheduleShareDialog`: Greeting, Introductory Message, Additional Instructions, Closing Note; plus `Save a copy to Announcements` checkbox. Defaults are derived from Organisation announcement template/uniform and selected group/Dojo. Generates a WhatsApp text preview and offers Copy/share. Checkbox controls whether a copy is saved to announcement history. This is a share composition flow, not a class record form. Source: [WeeklyScheduleDialogs.kt](app/src/main/java/com/example/ui/components/WeeklyScheduleDialogs.kt).

## 6. Attendance

### 6.1 Mark Session Attendance — date + one mark per active student

**Form:** `SessionAttendanceSheetDialog`, used from Attendance and Schedule screens. Header is **Mark Session Attendance** with schedule/class title and time (display-only). Visible date field: `Session Date *` (`attendanceDateStr`, date picker, no future dates). Active students in the schedule Dojo are shown as per-student Present/Absent controls; unmarked is a third state. Bulk controls: `All Present`, `All Absent`, `Reset`. Summary displays Present/Absent/Unmarked counts.

Unmarked records trigger **Incomplete Attendance** dialog with Review Unmarked or Save Anyway. Save stores `AttendanceSession`: orgId, dojoId, classId, date, sessionTime, title, instructorName, present/absent/unmarked student IDs and totalStudents. These are populated from selected schedule and mark controls rather than separately edited. A matching session is updated; otherwise created. `canMarkAttendance` gates controls and save. Source: [AttendanceComponents.kt](app/src/main/java/com/example/ui/components/AttendanceComponents.kt), [AttendanceScreen.kt](app/src/main/java/com/example/ui/screens/AttendanceScreen.kt), [SchedulesScreen.kt](app/src/main/java/com/example/ui/screens/SchedulesScreen.kt).

## 7. Fees and grading

### 7.1 Record Fee Payment — 6 controls

**Form:** `RecordPaymentDialog`, title **Record Fee Payment**.

| UI order / label | Property/key | Type/default | Required |
|---|---|---|---|
| Student | `studentId` / `studentId` | Dropdown of provided students; preselected student or first student | Must resolve to a student for save. |
| Amount ({currency symbol}) * | `amountStr` / `amount` | Numeric text; default `500` | Required positive numeric amount; currency symbol from Organisation. |
| Payment Method | `paymentMethod` / `paymentMethod` | Chips: `UPI`, `Cash`, `Bank Transfer`, `Cheque`, `Other`; default UPI | Selected method. |
| Payment Date * | `paymentDate` / `paymentDate` | Date picker; today default; future dates allowed | Labelled required, but `canConfirmPayment` checks only a nonblank student ID and amount greater than zero; it does not validate the date. |
| Receipt Number | `receiptNumber` / `receiptNumber` | Text; default `RCP-{currentTime modulo 100000}` | Optional. |
| Notes / Transaction Ref | `notes` / `notes` | Text | Optional. |

`dojoId`, studentName, owner/org IDs, actor and timestamps are populated internally. Hidden `feePeriod` is derived from the selected student's `feePlan` (fallback `Monthly`) and saved on `Payment`; it is not independently selectable. No payment edit form was found in this UI inventory. No explicit transaction/idempotency behavior is in this composable. Source: [FeesScreen.kt](app/src/main/java/com/example/ui/screens/FeesScreen.kt).

### 7.2 Award Belt Promotion — 7 displayed controls

**Form:** `RecordPromotionDialog`, title **Award Belt Promotion**; 7 displayed controls including read-only Previous Belt.

| UI order / label | Property/key | Type/default | Required / behavior |
|---|---|---|---|
| Karateka | `studentId` | Student dropdown; preselected or first student | Chooses student; student name/Dojo populated internally. Save validation requires a nonblank student ID. |
| Previous Belt | `previousBelt` | Disabled/read-only text from selected student, fallback White Belt | Automatically updates when selected student changes. |
| New Belt Awarded * | `newBelt` | Dropdown; default Yellow Belt | `White Belt`, `Yellow Belt`, `Orange Belt`, `Green Belt`, `Blue Belt`, `Purple Belt`, `Brown Belt`, `Black Belt (1st Dan)`, `Black Belt (2nd Dan)`, `Black Belt (3rd Dan+)`. Save does not separately validate this value. |
| Grading / Promotion Date * | `promotionDate` | Date picker; today default | Labelled required; Save validation checks only student ID. |
| Chief Examiner / Sensei | `examinerName` | Text; default `Shihan Jagadish` | Optional. |
| Certificate Serial # | `certificateNumber` | Text; default `DAN-{currentTime modulo 100000}` | Optional. |
| Examiner Comments & Performance | `comments` | Multiline text; default `Excellent execution of Kata and Kumite technique.` | Optional. |

Save populates org/dojo/owner/student fields and creates promotion. Source: [BeltsScreen.kt](app/src/main/java/com/example/ui/screens/BeltsScreen.kt).

## 8. Instructor/Sensei accounts

### 8.1 Add/Edit Instructor Account — 4 base controls plus conditional permissions

**Form:** `InstructorAccountEditorDialog`; title **Add Sensei / Instructor** or **Edit Instructor Account**. Order: Google Sign-In notice → Sensei Full Name → Google / Gmail Address → Account Role → Assigned Dojos → Granular Permissions (Sensei only).

| UI control | Model property/key | Type/default / rules |
|---|---|---|
| Sensei Full Name * | `fullName` | Text; required nonblank. |
| Google / Gmail Address * | `email`, normalized into `email`/`emailLower` | Text; required and `InstructorPermissionUtil.isValidGoogleEmail`; inline error when invalid. |
| Account Role | `role` | If allowed: `Sensei (Custom Perms)` or `Shihan (Branch Admin)`; otherwise fixed Sensei. Shihan role receives full permissions. |
| Assigned Dojos * | `assignedDojoIds` | Multi-select checklist; must select ≥1; one available Dojo is auto-selected. |
| Granular Permissions | `permissions` | Sensei-only switches, grouped Students / Attendance & Schedules / Events & Belt Grading / Fees & Reports (Sensitive). |

Permission switches: View Students, Add Students, Edit Students, Archive / Remove Students; View Attendance, Mark Attendance, View Schedules, Manage Schedules; View Events, Manage Events, Manage Belts; View Fees, Manage Fees, View Reports. Enabling dependent manage/add/edit/archive/mark toggles also enables corresponding view permission. Shihan displays explanatory text instead of toggles. New status is `invited`; edit preserves existing status. Saves normalized email and distinct assigned IDs. Source: [InstructorManagementSection.kt](app/src/main/java/com/example/ui/components/InstructorManagementSection.kt), [Models.kt](app/src/main/java/com/example/model/Models.kt).

## 9. Other selectors/settings forms

- **Select Language**: immediate-selection radio rows from `AppLanguage`: English, Tamil, Hindi, Telugu, Kannada, Malayalam, Marathi. This is a setting, not a record form. Source [Translations.kt](app/src/main/java/com/example/i18n/Translations.kt), [SettingsScreen.kt](app/src/main/java/com/example/ui/screens/SettingsScreen.kt).
- **Select Operational Currency** (Settings): immediate radio choices from `SupportedCurrencies`: INR, USD, EUR, GBP, AED, SGD, JPY. This list differs from Edit Organisation dialog choices, which includes AUD and orders GBP before EUR. Currency is saved by copying Organisation.
- **Student image crop dialog**: image-only manipulation (zoom/pan/crop), not a student field form. Result is compressed image payload used as `photoUrl` upload.
- Archive/Delete confirmation dialogs, receipt preview and read-only review panels do not edit record fields and are excluded from form counts.

## 10. Role and permission availability

`MainAppScreen` describes Founder/Top Sensei as organisation-wide administration; Shihan as assigned-branch admin; Sensei as permission-gated within assigned Dojo. `SettingsScreen` exposes branch creation to founder/top_sensei; editing a Dojo may be available to founder/top_sensei/shihan for that branch. Instructor account management is shown only when `InstructorPermissionUtil.canManageInstructors` permits it; Shihan has assigned-branch account management. Sensei sees an access summary in Settings. `MainAppScreen` uses permission checks for add/edit students, marking attendance, schedules, events, fees and belt management. Parent/student roles have no record-management form identified in these management screens. Source: [MainAppScreen.kt](app/src/main/java/com/example/ui/MainAppScreen.kt), [SettingsScreen.kt](app/src/main/java/com/example/ui/screens/SettingsScreen.kt), [InstructorPermissionUtil.kt](app/src/main/java/com/example/util/InstructorPermissionUtil.kt).

## 11. Summary and source/model inconsistencies

### Form count

**20 form/workflow types** are inventoried: onboarding wizard; onboarding extra-branch subform; organisation edit (including its currency selector); WhatsApp template edit; Dojo add/edit dialog; full-screen AddBranch; student register/edit; bulk student import; event create/edit; class create/edit; weekly schedule builder; weekly session editor; publish class notice; weekly-share composition; attendance marking; fee payment; belt promotion; instructor account editor; language picker; and Settings currency picker. The main record forms have these visible input/control counts: onboarding 13 base + 3 per extra branch; organisation edit 16; Dojo form 13; AddBranch 13; student form 16; event 7; class schedule variable (5 top-level values, weekday selection, plus 2 timing values per batch and conditional batch label/day scope); weekly builder 3 + repeated sessions; weekly session 6 visible + 1 hidden draft value; notice 2; attendance date + marks per active student; payment 6; belt promotion 7; instructor 4 base + role, Dojo multi-select and Sensei permission switches.

### Shared fields

`name` is used across Organisation/Dojo; `city`, `address`, status and logo/photo are repeated concepts. `dojoId` is selected or injected for students, schedules, events, attendance, payments and grading. `createdAt`/`updatedAt`, `orgId`, `ownerUid`, author/actor IDs are generally stored but not directly edited. Date values are strings in models and normalized from UI display format.

### Conditional fields

Onboarding short-name editor, code customization, India/non-India state control, suggested cities and extra-branch editor; student Dojo selector only with multiple Dojos; student ID generated/read-only and age calculated/read-only; class weekend/day scopes, batch labels and multi-batch controls; one-time schedule label/day behavior; Shihan role suppresses granular permission switches; attendance per-student marks and incomplete warning depend on active roster; image crop/progress/error/retry panels depend on selected image/upload state.

### Internal-but-not-displayed values (not exhaustive schema dumps)

Most forms inject identity/scope/audit values rather than asking the user: document IDs, org/dojo ownership, creator/publisher/recorder UID, timestamps, status defaults, linked child IDs and computed relationships. Student editor additionally retains address, locality, postal code and notes from existing record without visible inputs; onboarding retains first-Dojo address/postal/logo and fixed martial art style; weekly session has hidden `instructions`; event scope/status are set from context/defaults; class `orgId`, `dojoId`, recurrence/day metadata are derived from the visible selections.

### UI/model/backend differences found from source comparison

1. Student tuition UI offers `Annual`, while Android `Student.feePlan` is unrestricted string and API/schema terminology elsewhere uses `Annually`; web must reflect observed UI choices if matching Android exactly.
2. Student model has `fatherName`, `motherName`, `studentMobile`, address/locality/postal, emergencyContact, leavingDate/leavingReason, trainingType/trainingLocation and other fields that this registration/edit UI does not expose. Existing values may be preserved, but there are no visible controls for them here.
3. Student UI displays a preview Student ID, but authoritative generation happens in save/repository path; do not treat preview as client-editable.
4. Organisation currency choices differ between Edit Organisation (`AUD` included) and Settings currency picker (`JPY` included, AUD absent). Both are source UI behavior.
5. Dojo edit UI edits only monthly/quarterly fees; model also stores halfYearlyFee/annuallyFee. They are not displayed by this dialog.
6. Class schedule UI properties use model aliases: class name→`title`, venue→`description`, session frequency→`recurrenceType`; target belts shown on schedule cards are not a schedule editor field.
7. `conductsPrivateClasses` is asked during onboarding but is only used in local draft/review in the inspected save path; it is not saved on Organisation or Dojo.

## Source index

- Onboarding screens: `app/src/main/java/com/example/ui/OnboardingScreen.kt`, `OnboardingSteps.kt`.
- Organisation and Dojo: `ui/components/EditOrganisationDialog.kt`, `ui/screens/SettingsScreen.kt`, `ui/screens/AddBranchScreen.kt`.
- Student: `ui/screens/StudentsScreen.kt`, `ui/components/BulkStudentImportDialog.kt`, `model/Models.kt`, `data/DojoRepository.kt`, `util/StudentCsvImportUtil.kt`.
- Events: `ui/screens/TournamentsScreen.kt`.
- Schedules/notices: `ui/screens/SchedulesScreen.kt`, `ui/components/WeeklyScheduleDialogs.kt`.
- Attendance: `ui/screens/AttendanceScreen.kt`, `ui/components/AttendanceComponents.kt`.
- Payments/grading: `ui/screens/FeesScreen.kt`, `ui/screens/BeltsScreen.kt`.
- Instructor accounts/permissions: `ui/components/InstructorManagementSection.kt`, `util/InstructorPermissionUtil.kt`, `model/Models.kt`.
- App navigation and role gating: `ui/MainAppScreen.kt`.
