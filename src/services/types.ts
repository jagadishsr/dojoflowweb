import { DojoFlowDataMode } from '../config/env';
import {
  ApiRecord,
  CreateDojoRequest,
  CreateStudentRequest,
  ListStatusFilter,
  MediaUploadItem,
  MediaUploadRequest,
  ReportResponse,
  ReportType,
  SessionOrganizationSummary,
  UpdateDojoRequest,
  UpdateOrganizationRequest,
  UpdateStudentRequest,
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
}
