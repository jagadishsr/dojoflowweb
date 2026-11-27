import { DojoFlowDataMode } from '../config/env';
import {
  ApiRecord,
  AttendanceSessionDto,
  CreateAnnouncementRequest,
  CreateAttendanceRequest,
  CreateDojoRequest,
  CreatePaymentRequest,
  CreateScheduleRequest,
  CreateStudentRequest,
  CreateTournamentRequest,
  ListStatusFilter,
  MediaUploadItem,
  MediaUploadRequest,
  ReportResponse,
  ReportType,
  SessionOrganizationSummary,
  UpdateAttendanceRequest,
  UpdateDojoRequest,
  UpdateOrganizationRequest,
  UpdateScheduleRequest,
  UpdateStudentRequest,
  UpdateTournamentRequest,
} from '../types/api';
import {
  AdminProfile,
  AnnouncementRecord,
  AttendanceDailyPoint,
  ClassSession,
  DashboardSnapshot,
  Dojo,
  FeeLedgerItem,
  GradingOrTournamentEvent,
  InstructorRecord,
  NotificationItem,
  Organisation,
  PaginatedResult,
  StudentRecord,
} from '../types/viewModels';

export interface ServiceRequestOptions {
  signal?: AbortSignal;
  limit?: number;
  cursor?: string;
  status?: ListStatusFilter;
}

export interface SessionContext {
  adminProfiles: AdminProfile[];
  activeAdmin: AdminProfile;
  organisations: SessionOrganizationSummary[];
  activeOrgId: string;
}

/**
 * Asynchronous Data Service Contract
 *
 * Implemented independently by:
 * 1. `demoServiceProvider.ts` (isolated Stage 1 preview data — read-only, no write methods)
 * 2. `httpsApiServiceProvider.ts` (existing DojoFLOW HTTPS Management API)
 */
export interface DojoFlowDataService {
  readonly mode: DojoFlowDataMode;

  clearSessionCaches?(): void;

  getSessionContext(options?: ServiceRequestOptions): Promise<SessionContext>;

  getOrganisation(
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<Organisation>;

  getDojos(
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<Dojo>>;

  getNotifications(
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<NotificationItem[]>;

  getDashboardSnapshot(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<DashboardSnapshot>;

  getStudents(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<StudentRecord>>;

  getInstructors(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<InstructorRecord>>;

  getSchedules(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<ClassSession>>;

  getAttendance(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<AttendanceDailyPoint>>;

  getFeeLedger(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<FeeLedgerItem>>;

  getGrading(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<GradingOrTournamentEvent>>;

  getTournaments(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<GradingOrTournamentEvent>>;

  getAnnouncements(
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<AnnouncementRecord>>;

  getReport(
    reportType: ReportType,
    selectedDojoId: string,
    orgId?: string,
    options?: ServiceRequestOptions,
  ): Promise<ReportResponse<ApiRecord>>;

  /**
   * Fetches an image through the authenticated HTTPS Management API media proxy
   * (`GET /v1/organizations/:orgId/media/:kind/:resourceId`).
   * Never connects directly to Firebase Storage.
   */
  fetchMediaBlob?(
    mediaUrlOrPath: string,
    signal?: AbortSignal,
  ): Promise<Blob | null>;

  /* ------------------------------------------------------------------------ */
  /* Milestone 1 Write Operations (Implemented ONLY in live API mode)         */
  /* ------------------------------------------------------------------------ */

  /** Partial update of allowlisted Organisation profile fields via PATCH /v1/organizations/:orgId */
  updateOrganisation?(
    orgId: string,
    payload: UpdateOrganizationRequest,
    signal?: AbortSignal,
  ): Promise<Organisation>;

  /** Idempotent Dojo creation via POST /v1/organizations/:orgId/dojos */
  createDojo?(
    orgId: string,
    payload: CreateDojoRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: Dojo; replayed: boolean }>;

  /** Partial Dojo update & Archive/Reactivate via PATCH /v1/organizations/:orgId/dojos/:dojoId */
  updateDojo?(
    orgId: string,
    dojoId: string,
    payload: UpdateDojoRequest,
    signal?: AbortSignal,
  ): Promise<Dojo>;

  /** Authenticated media upload via POST /v1/organizations/:orgId/media (multipart/form-data) */
  uploadMedia?(
    orgId: string,
    request: MediaUploadRequest,
    signal?: AbortSignal,
  ): Promise<MediaUploadItem>;

  /* ------------------------------------------------------------------------ */
  /* Milestone 2 Student Operations (Implemented ONLY in live API mode)       */
  /* ------------------------------------------------------------------------ */

  /** Fetch full Student record via GET /v1/organizations/:orgId/students/:studentId */
  getStudent?(
    orgId: string,
    studentId: string,
    signal?: AbortSignal,
  ): Promise<StudentRecord>;

  /** Idempotent Student registration via POST /v1/organizations/:orgId/students */
  createStudent?(
    orgId: string,
    payload: CreateStudentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: StudentRecord; replayed: boolean }>;

  /** Diff-only Student update & Archive/Reactivate via PATCH /v1/organizations/:orgId/students/:studentId */
  updateStudent?(
    orgId: string,
    studentId: string,
    payload: UpdateStudentRequest,
    signal?: AbortSignal,
  ): Promise<StudentRecord>;

  /* ------------------------------------------------------------------------ */
  /* Android Form Parity Operations (Implemented ONLY in live API mode)       */
  /* ------------------------------------------------------------------------ */

  /** Paginated fetch of active students in a dojo (or org) for Attendance & Payments */
  getAllStudentsInScope?(
    selectedDojoId: string,
    orgId: string,
    options?: { status?: 'active' | 'inactive'; maxRecords?: number; signal?: AbortSignal },
  ): Promise<StudentRecord[]>;

  /** Idempotent Tournament creation via POST /v1/organizations/:orgId/tournaments */
  createTournament?(
    orgId: string,
    payload: CreateTournamentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: GradingOrTournamentEvent; replayed: boolean }>;

  /** Diff-only Tournament update via PATCH /v1/organizations/:orgId/tournaments/:tournamentId */
  updateTournament?(
    orgId: string,
    tournamentId: string,
    payload: UpdateTournamentRequest,
    signal?: AbortSignal,
  ): Promise<GradingOrTournamentEvent>;

  /** Idempotent Class Schedule creation via POST /v1/organizations/:orgId/schedules */
  createSchedule?(
    orgId: string,
    payload: CreateScheduleRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: ClassSession; replayed: boolean }>;

  /** Diff-only Class Schedule update via PATCH /v1/organizations/:orgId/schedules/:scheduleId */
  updateSchedule?(
    orgId: string,
    scheduleId: string,
    payload: UpdateScheduleRequest,
    signal?: AbortSignal,
  ): Promise<ClassSession>;

  /** Idempotent Announcement / Class Notice creation via POST /v1/organizations/:orgId/announcements */
  createAnnouncement?(
    orgId: string,
    payload: CreateAnnouncementRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: AnnouncementRecord; replayed: boolean }>;

  /** Exhaustively paginated schedules list for Attendance schedule selection (no 50-record cap) */
  getAllSchedulesInScope?(
    selectedDojoId: string,
    orgId: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ items: ClassSession[]; complete: boolean }>;

  /** Raw Attendance sessions list for matching existing session by (dojoId, classId, date) */
  getAttendanceSessions?(
    selectedDojoId: string,
    orgId: string,
    options?: ServiceRequestOptions,
  ): Promise<PaginatedResult<AttendanceSessionDto>>;

  /** Exhaustively paginated raw Attendance sessions list for reliable POST vs PATCH lookup */
  getAllAttendanceSessionsInScope?(
    selectedDojoId: string,
    orgId: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ items: AttendanceSessionDto[]; complete: boolean }>;

  /** Idempotent Attendance session creation via POST /v1/organizations/:orgId/attendance */
  createAttendance?(
    orgId: string,
    payload: CreateAttendanceRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: AttendanceSessionDto; replayed: boolean }>;

  /** Attendance session update via PATCH /v1/organizations/:orgId/attendance/:sessionId */
  updateAttendance?(
    orgId: string,
    sessionId: string,
    payload: UpdateAttendanceRequest,
    signal?: AbortSignal,
  ): Promise<AttendanceSessionDto>;

  /** Idempotent Fee Payment creation via POST /v1/organizations/:orgId/payments */
  createPayment?(
    orgId: string,
    payload: CreatePaymentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ): Promise<{ item: FeeLedgerItem; replayed: boolean }>;
}
