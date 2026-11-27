/**
 * DojoFLOW Web — Authoritative HTTPS Management API DTO Contracts
 *
 * Derived directly from DOJOFLOW_WEB_INTEGRATION_REFERENCE.md
 * (functions/src/api/* and app/src/main/java/com/example/model/Models.kt).
 *
 * Rules:
 * - Do not invent fields, endpoints, enum values, or permissions.
 * - Legacy Firestore records may omit optional fields or contain historical extras;
 *   response DTOs keep non-guaranteed fields optional for safe tolerance.
 * - Firestore timestamps serialize as `{ _seconds, _nanoseconds }`, not ISO strings.
 */

export type ApiAdminRole = 'founder' | 'top_sensei';

export type AndroidRole =
  | 'founder'
  | 'top_sensei'
  | 'shihan'
  | 'sensei'
  | 'student'
  | 'parent';

export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD' | 'JPY';

export type PaymentMethod = 'UPI' | 'Cash' | 'Bank Transfer' | 'Cheque' | 'Other';

export type FeePeriod = 'Monthly' | 'Quarterly' | 'Half-yearly' | 'Annually';

export type ListStatusFilter =
  | 'active'
  | 'inactive'
  | 'invited'
  | 'disabled'
  | 'revoked'
  | 'upcoming'
  | 'completed';

export type DojoStatus = 'active' | 'inactive';
export type StudentStatus = 'active' | 'inactive';
export type InstructorRole = 'sensei' | 'shihan';
export type InstructorStatus = 'invited' | 'active' | 'disabled' | 'revoked';
export type TournamentStatus = 'upcoming' | 'completed';

export type ReportType = 'students' | 'attendance' | 'fees' | 'grading' | 'events';

export type MediaKind =
  | 'studentProfile'
  | 'dojoEvent'
  | 'organizationEvent'
  | 'organizationLogo'
  | 'dojoLogo';

export type InstructorPermissionKey =
  | 'viewStudents'
  | 'addStudents'
  | 'editStudents'
  | 'deleteStudents'
  | 'viewAttendance'
  | 'markAttendance'
  | 'viewSchedules'
  | 'manageSchedules'
  | 'viewEvents'
  | 'manageEvents'
  | 'viewFees'
  | 'manageFees'
  | 'viewReports'
  | 'manageBelts';

export type InstructorPermissionsMap = Partial<
  Record<InstructorPermissionKey, boolean>
> &
  Record<string, boolean>;

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'APPCHECK_REQUIRED'
  | 'APPCHECK_INVALID'
  | 'ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'MEDIA_UNAVAILABLE'
  | 'METHOD_NOT_ALLOWED'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'PHOTO_TRANSFER_REQUIRED'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'VALIDATION_ERROR'
  | 'APPCHECK_NOT_CONFIGURED'
  | 'INTERNAL';

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId: string;
  };
}

export interface FirestoreTimestampJson {
  _seconds: number;
  _nanoseconds: number;
}

export interface ApiRecord {
  id: string;
  orgId: string;
  ownerUid?: string;
  createdAt?: FirestoreTimestampJson | null;
  updatedAt?: FirestoreTimestampJson | null;
  [field: string]: unknown;
}

export interface ItemResponse<T> {
  item: T;
}

export interface PageResponse<T> {
  items: T[];
  nextCursor: string | null;
}

export interface CreateResponse<T> {
  item: T;
  replayed: boolean;
}

export interface DeleteResponse {
  deleted: true;
  id: string;
}

export interface ListQueryParams {
  limit?: number;
  dojoId?: string;
  status?: ListStatusFilter;
  cursor?: string;
}

/* -------------------------------------------------------------------------- */
/* Session, Organization, Dashboard & Reports                                 */
/* -------------------------------------------------------------------------- */

export interface SessionOrganizationSummary {
  id: string;
  name: string;
}

export interface SessionResponse {
  uid: string;
  role: ApiAdminRole;
  organisations: SessionOrganizationSummary[];
}

export interface OrganizationsListResponse {
  items: SessionOrganizationSummary[];
}

export interface UserProfileDto {
  id?: string;
  uid: string;
  email?: string;
  displayName?: string;
  role: AndroidRole;
  orgId?: string;
  status?: string;
  onboardingStatus?: string;
  assignedDojoIds?: string[];
  permissions?: InstructorPermissionsMap;
  revoked?: boolean;
  onboardingStep?: number;
  createdAt?: FirestoreTimestampJson | null;
  updatedAt?: FirestoreTimestampJson | null;
}

export interface OrganizationDto {
  id: string;
  ownerUid?: string;
  name?: string;
  shortName?: string;
  martialArtStyle?: string;
  country?: string;
  language?: string;
  contactEmail?: string;
  contactPhone?: string;
  topSenseiName?: string;
  address?: string;
  city?: string;
  state?: string;
  website?: string;
  description?: string;
  dateOfEstablishment?: string;
  logoUrl?: string;
  affiliation?: string;
  announcementGreeting?: string;
  announcementClosing?: string;
  defaultUniform?: string;
  defaultItemsToBring?: string;
  currency?: Currency | string;
  createdAt?: FirestoreTimestampJson | null;
  updatedAt?: FirestoreTimestampJson | null;
  [field: string]: unknown;
}

export interface UpdateOrganizationRequest {
  name?: string;
  shortName?: string;
  martialArtStyle?: string;
  country?: string;
  language?: string;
  contactEmail?: string;
  contactPhone?: string;
  topSenseiName?: string;
  address?: string;
  city?: string;
  state?: string;
  website?: string;
  description?: string;
  dateOfEstablishment?: string;
  affiliation?: string;
  announcementGreeting?: string;
  announcementClosing?: string;
  defaultUniform?: string;
  defaultItemsToBring?: string;
  currency?: Currency | string;
}

export interface DashboardCountsDto {
  dojos: number;
  students: number;
  instructors: number;
  attendance: number;
  payments: number;
  grading: number;
  tournaments: number;
}

export interface DashboardDto {
  generatedAt: string;
  counts: DashboardCountsDto;
}

export interface DashboardResponse {
  item: DashboardDto;
}

export interface ReportResponse<T extends ApiRecord = ApiRecord> {
  reportType: ReportType;
  generatedAt: string;
  items: T[];
  nextCursor: string | null;
}

/* -------------------------------------------------------------------------- */
/* Resource Record DTOs (Android Firestore + API Shapes)                      */
/* -------------------------------------------------------------------------- */

export interface DojoDto extends ApiRecord {
  name?: string;
  shortName?: string;
  address?: string;
  locality?: string;
  city?: string;
  cityCode?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  contactNumber?: string;
  email?: string;
  assignedShihanUids?: string[];
  openingDate?: string;
  logoUrl?: string;
  status?: DojoStatus | string;
  monthlyFee?: number;
  quarterlyFee?: number;
  halfYearlyFee?: number;
  annuallyFee?: number;
}

export interface CreateDojoRequest {
  name: string;
  shortName?: string;
  address?: string;
  locality?: string;
  city?: string;
  cityCode?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  contactNumber?: string;
  email?: string;
  assignedShihanUids?: string[];
  openingDate?: string;
  status?: DojoStatus;
  monthlyFee?: number;
  quarterlyFee?: number;
  halfYearlyFee?: number;
  annuallyFee?: number;
}

export type UpdateDojoRequest = Partial<CreateDojoRequest>;

export interface StudentDto extends ApiRecord {
  dojoId?: string;
  managingDojoId?: string;
  fullName?: string;
  gender?: string;
  dateOfBirth?: string;
  age?: number;
  photoUrl?: string;
  fatherName?: string;
  motherName?: string;
  parentGuardianName?: string;
  parentGuardianMobile?: string;
  studentMobile?: string;
  email?: string;
  address?: string;
  locality?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  admissionDate?: string;
  trainingType?: string;
  trainingMode?: string;
  batchClass?: string;
  trainingAddress?: string;
  trainingLocation?: string;
  onlineMeetingInfo?: string;
  currentBelt?: string;
  studentDesignation?: string;
  emergencyContact?: string;
  notes?: string;
  feePlan?: string;
  rollNumber?: string;
  status?: StudentStatus | string;
  leavingDate?: string;
  leavingReason?: string;
}

export interface CreateStudentRequest {
  dojoId: string;
  fullName: string;
  currentBelt: string;
  managingDojoId?: string;
  gender?: string;
  dateOfBirth?: string;
  age?: number;
  fatherName?: string;
  motherName?: string;
  parentGuardianName?: string;
  parentGuardianMobile?: string;
  studentMobile?: string;
  email?: string;
  address?: string;
  locality?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  admissionDate?: string;
  trainingType?: string;
  trainingMode?: string;
  batchClass?: string;
  trainingAddress?: string;
  trainingLocation?: string;
  onlineMeetingInfo?: string;
  studentDesignation?: string;
  emergencyContact?: string;
  notes?: string;
  feePlan?: string;
  status?: StudentStatus;
  leavingDate?: string;
  leavingReason?: string;
}

export type UpdateStudentRequest = Partial<CreateStudentRequest>;

export interface InstructorAccountDto extends ApiRecord {
  fullName?: string;
  email?: string;
  emailLower?: string;
  role?: InstructorRole | string;
  status?: InstructorStatus | string;
  linkedUid?: string;
  createdByUid?: string;
  assignedDojoIds?: string[];
  permissions?: InstructorPermissionsMap;
  notes?: string;
}

export interface CreateInstructorRequest {
  fullName: string;
  email: string;
  emailLower?: string;
  role?: InstructorRole;
  assignedDojoIds?: string[];
  permissions?: InstructorPermissionsMap;
  status?: InstructorStatus;
  notes?: string;
}

export type UpdateInstructorRequest = Partial<CreateInstructorRequest>;

export interface ScheduleEntryDto {
  dayOrDate: string;
  sessionTime: string;
  activity: string;
  isNoClass: boolean;
}

export interface ClassScheduleDto extends ApiRecord {
  dojoId?: string;
  instructorUid?: string;
  instructorName?: string;
  title?: string;
  description?: string;
  startDate?: string;
  startTime?: string;
  endTime?: string;
  daysOfWeek?: string[];
  recurrenceType?: string;
  instructions?: string;
  entriesJson?: string;
  uniform?: string;
  itemsToBring?: string;
  specialNotice?: string;
  announcementText?: string;
}

export interface CreateScheduleRequest {
  dojoId: string;
  title: string;
  startTime: string;
  endTime: string;
  instructorUid?: string;
  instructorName?: string;
  description?: string;
  startDate?: string;
  daysOfWeek?: string[];
  recurrenceType?: string;
  instructions?: string;
  entriesJson?: string;
  uniform?: string;
  itemsToBring?: string;
  specialNotice?: string;
  announcementText?: string;
}

export type UpdateScheduleRequest = Partial<CreateScheduleRequest>;

export interface AttendanceSessionDto extends ApiRecord {
  dojoId?: string;
  classId?: string;
  date?: string;
  sessionTime?: string;
  title?: string;
  instructorName?: string;
  presentStudentIds?: string[];
  absentStudentIds?: string[];
  unmarkedStudentIds?: string[];
  totalStudents?: number;
}

export interface CreateAttendanceRequest {
  dojoId: string;
  date: string;
  classId?: string;
  sessionTime?: string;
  title?: string;
  instructorName?: string;
  presentStudentIds?: string[];
  absentStudentIds?: string[];
  unmarkedStudentIds?: string[];
  totalStudents?: number;
}

export type UpdateAttendanceRequest = Partial<CreateAttendanceRequest>;

export interface PaymentDto extends ApiRecord {
  dojoId?: string;
  studentId?: string;
  studentName?: string;
  amount?: number;
  paymentMethod?: PaymentMethod | string;
  feePeriod?: FeePeriod | string;
  receiptNumber?: string;
  paymentDate?: string;
  notes?: string;
  recordedByUid?: string;
  currency?: Currency | string;
}

export interface CreatePaymentRequest {
  dojoId: string;
  studentId: string;
  amount: number;
  studentName?: string;
  paymentMethod?: PaymentMethod;
  feePeriod?: FeePeriod;
  receiptNumber?: string;
  paymentDate?: string;
  notes?: string;
  currency?: Currency;
}

/**
 * Payment PATCH is strictly restricted to editable receipt metadata.
 * Amount, studentId, dojoId, ownerUid, orgId, and recordedByUid are immutable.
 */
export type UpdatePaymentRequest = Partial<
  Pick<
    CreatePaymentRequest,
    'paymentMethod' | 'feePeriod' | 'receiptNumber' | 'paymentDate' | 'notes' | 'currency'
  >
>;

export interface BeltPromotionDto extends ApiRecord {
  dojoId?: string;
  studentId?: string;
  studentName?: string;
  previousBelt?: string;
  newBelt?: string;
  promotionDate?: string;
  examinerName?: string;
  comments?: string;
  certificateNumber?: string;
}

export interface CreateGradingRequest {
  dojoId: string;
  studentId: string;
  studentName?: string;
  previousBelt?: string;
  newBelt?: string;
  promotionDate?: string;
  examinerName?: string;
  comments?: string;
  certificateNumber?: string;
}

export type UpdateGradingRequest = Partial<CreateGradingRequest>;

export interface AnnouncementDto extends ApiRecord {
  dojoId?: string;
  scheduleId?: string;
  title?: string;
  message?: string;
  publishedBy?: string;
  targetAudience?: string;
}

export interface CreateAnnouncementRequest {
  dojoId: string;
  message: string;
  scheduleId?: string;
  title?: string;
  targetAudience?: string;
}

export type UpdateAnnouncementRequest = Partial<CreateAnnouncementRequest>;

export interface TournamentDto extends ApiRecord {
  dojoId?: string;
  name?: string;
  date?: string;
  venue?: string;
  organizer?: string;
  registrationDeadline?: string;
  description?: string;
  posterUrl?: string;
  status?: TournamentStatus | string;
}

export interface CreateTournamentRequest {
  name: string;
  date: string;
  dojoId?: string;
  venue?: string;
  organizer?: string;
  registrationDeadline?: string;
  description?: string;
  status?: TournamentStatus;
}

export type UpdateTournamentRequest = Partial<CreateTournamentRequest>;

/* -------------------------------------------------------------------------- */
/* Media Upload & Proxy Contract                                              */
/* -------------------------------------------------------------------------- */

export interface MediaUploadRequest {
  kind: MediaKind;
  resourceId: string;
  dojoId?: string;
  file: Blob | File;
  fileName?: string;
}

export interface MediaUploadItem {
  kind: MediaKind;
  resourceId: string;
  mediaUrl: string;
}

export interface MediaUploadResponse {
  item: MediaUploadItem;
}
