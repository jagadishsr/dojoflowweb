import {
  AuthenticatedUserIdentity,
  mapAnnouncementDtoToViewModel,
  mapAttendanceSessionsToDailyPoints,
  mapBeltPromotionDtoToViewModel,
  mapDashboardDtosToSnapshot,
  mapDojoDtoToViewModel,
  mapInstructorDtoToViewModel,
  mapOrganizationDtoToViewModel,
  mapPaymentDtoToViewModel,
  mapScheduleDtoToViewModel,
  mapSessionToAdminProfile,
  mapStudentDtoToViewModel,
  mapTournamentDtoToViewModel,
} from '../mappers/dojoFlowMappers';
import {
  AnnouncementDto,
  ApiRecord,
  AttendanceSessionDto,
  BeltPromotionDto,
  ClassScheduleDto,
  CreateAnnouncementRequest,
  CreateAttendanceRequest,
  CreateDojoRequest,
  CreateGradingRequest,
  CreateInstructorRequest,
  CreatePaymentRequest,
  CreateResponse,
  CreateScheduleRequest,
  CreateStudentRequest,
  CreateTournamentRequest,
  DashboardResponse,
  DeleteResponse,
  DojoDto,
  InstructorAccountDto,
  ItemResponse,
  ListQueryParams,
  MediaKind,
  MediaUploadRequest,
  MediaUploadResponse,
  OrganizationDto,
  OrganizationsListResponse,
  PageResponse,
  PaymentDto,
  ReportResponse,
  ReportType,
  SessionResponse,
  StudentDto,
  TournamentDto,
  UpdateAnnouncementRequest,
  UpdateAttendanceRequest,
  UpdateDojoRequest,
  UpdateGradingRequest,
  UpdateInstructorRequest,
  UpdateOrganizationRequest,
  UpdatePaymentRequest,
  UpdateScheduleRequest,
  UpdateStudentRequest,
  UpdateTournamentRequest,
} from '../types/api';
import {
  DashboardSnapshot,
  NotificationItem,
} from '../types/viewModels';
import { DojoFlowApiError, DojoFlowHttpClient } from './httpClient';
import {
  DojoFlowDataService,
  ServiceRequestOptions,
  SessionContext,
} from './types';

/**
 * HTTPS Management API Service Provider
 *
 * Implements the exact endpoint inventory documented in
 * DOJOFLOW_WEB_INTEGRATION_REFERENCE.md.
 *
 * Strictly enforces:
 * - Zero direct Firestore or Firebase Storage access.
 * - Zero invented endpoints, fields, permissions, or mixed demo data.
 * - DELETE methods implemented ONLY for: dojos, students, schedules, announcements, tournaments.
 * - Idempotency-Key required on collection POST creates.
 * - Cursor-based pagination (limit 1-100, cursor from nextCursor).
 */

const DEFAULT_PAGE_LIMIT = 50;

function clampLimit(limit?: number): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return DEFAULT_PAGE_LIMIT;
  }
  return Math.min(100, Math.max(1, Math.trunc(limit)));
}

function buildListQuery(
  selectedDojoId?: string,
  options?: ServiceRequestOptions,
): Record<string, string | number | undefined> {
  return {
    limit: clampLimit(options?.limit),
    dojoId:
      selectedDojoId && selectedDojoId !== 'all' ? selectedDojoId : undefined,
    status: options?.status,
    cursor: options?.cursor,
  };
}

function requireOrgId(orgId?: string): string {
  const trimmed = orgId?.trim();
  if (!trimmed) {
    throw new DojoFlowApiError({
      status: 0,
      code: 'VALIDATION_ERROR',
      message:
        'An authorised organisation ID is required before querying organisation resources.',
      retryable: false,
    });
  }
  return encodeURIComponent(trimmed);
}

/**
 * Low-level typed API client exposing the exact implemented HTTPS routes
 * (reads, idempotent creates, partial updates, permitted deletes, media proxy).
 */
export class DojoFlowManagementEndpoints {
  constructor(private readonly http: DojoFlowHttpClient) {}

  /* Session & Organisations */
  getSession(signal?: AbortSignal) {
    return this.http.get<SessionResponse>('/v1/session', { signal });
  }

  listOrganizations(signal?: AbortSignal) {
    return this.http.get<OrganizationsListResponse>('/v1/organizations', {
      signal,
    });
  }

  getOrganization(orgId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<OrganizationDto>>(
      `/v1/organizations/${requireOrgId(orgId)}`,
      { signal },
    );
  }

  updateOrganization(
    orgId: string,
    payload: UpdateOrganizationRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<OrganizationDto>>(
      `/v1/organizations/${requireOrgId(orgId)}`,
      payload,
      { signal },
    );
  }

  getDashboard(orgId: string, signal?: AbortSignal) {
    return this.http.get<DashboardResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/dashboard`,
      { signal },
    );
  }

  getReport<T extends ApiRecord = ApiRecord>(
    orgId: string,
    reportType: ReportType,
    query?: Pick<ListQueryParams, 'limit' | 'cursor' | 'dojoId'>,
    signal?: AbortSignal,
  ) {
    return this.http.get<ReportResponse<T>>(
      `/v1/organizations/${requireOrgId(orgId)}/reports/${encodeURIComponent(reportType)}`,
      {
        signal,
        query: {
          limit: query?.limit ? clampLimit(query.limit) : undefined,
          cursor: query?.cursor,
          dojoId: query?.dojoId,
        },
      },
    );
  }

  /* Dojos (GET list/item, POST, PATCH, DELETE) */
  listDojos(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<DojoDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/dojos`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getDojo(orgId: string, dojoId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<DojoDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/dojos/${encodeURIComponent(dojoId)}`,
      { signal },
    );
  }

  createDojo(
    orgId: string,
    payload: CreateDojoRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<DojoDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/dojos`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateDojo(
    orgId: string,
    dojoId: string,
    payload: UpdateDojoRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<DojoDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/dojos/${encodeURIComponent(dojoId)}`,
      payload,
      { signal },
    );
  }

  deleteDojo(orgId: string, dojoId: string, signal?: AbortSignal) {
    return this.http.delete<DeleteResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/dojos/${encodeURIComponent(dojoId)}`,
      { signal },
    );
  }

  /* Students (GET list/item, POST, PATCH, DELETE) */
  listStudents(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<StudentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/students`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getStudent(orgId: string, studentId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<StudentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/students/${encodeURIComponent(studentId)}`,
      { signal },
    );
  }

  createStudent(
    orgId: string,
    payload: CreateStudentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<StudentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/students`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateStudent(
    orgId: string,
    studentId: string,
    payload: UpdateStudentRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<StudentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/students/${encodeURIComponent(studentId)}`,
      payload,
      { signal },
    );
  }

  deleteStudent(orgId: string, studentId: string, signal?: AbortSignal) {
    return this.http.delete<DeleteResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/students/${encodeURIComponent(studentId)}`,
      { signal },
    );
  }

  /* Instructors (GET list/item, POST, PATCH — DELETE intentionally excluded by API) */
  listInstructors(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<InstructorAccountDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/instructors`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getInstructor(orgId: string, instructorId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<InstructorAccountDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/instructors/${encodeURIComponent(instructorId)}`,
      { signal },
    );
  }

  createInstructor(
    orgId: string,
    payload: CreateInstructorRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<InstructorAccountDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/instructors`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateInstructor(
    orgId: string,
    instructorId: string,
    payload: UpdateInstructorRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<InstructorAccountDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/instructors/${encodeURIComponent(instructorId)}`,
      payload,
      { signal },
    );
  }

  /* Schedules (GET list/item, POST, PATCH, DELETE) */
  listSchedules(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<ClassScheduleDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/schedules`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getSchedule(orgId: string, scheduleId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<ClassScheduleDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/schedules/${encodeURIComponent(scheduleId)}`,
      { signal },
    );
  }

  createSchedule(
    orgId: string,
    payload: CreateScheduleRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<ClassScheduleDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/schedules`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateSchedule(
    orgId: string,
    scheduleId: string,
    payload: UpdateScheduleRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<ClassScheduleDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/schedules/${encodeURIComponent(scheduleId)}`,
      payload,
      { signal },
    );
  }

  deleteSchedule(orgId: string, scheduleId: string, signal?: AbortSignal) {
    return this.http.delete<DeleteResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/schedules/${encodeURIComponent(scheduleId)}`,
      { signal },
    );
  }

  /* Attendance (GET list/item, POST, PATCH — DELETE intentionally excluded by API) */
  listAttendance(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<AttendanceSessionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/attendance`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getAttendanceSession(orgId: string, sessionId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<AttendanceSessionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/attendance/${encodeURIComponent(sessionId)}`,
      { signal },
    );
  }

  createAttendance(
    orgId: string,
    payload: CreateAttendanceRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<AttendanceSessionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/attendance`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateAttendance(
    orgId: string,
    sessionId: string,
    payload: UpdateAttendanceRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<AttendanceSessionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/attendance/${encodeURIComponent(sessionId)}`,
      payload,
      { signal },
    );
  }

  /* Payments (GET list/item, POST, PATCH metadata only — DELETE intentionally excluded by API) */
  listPayments(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<PaymentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/payments`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getPayment(orgId: string, paymentId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<PaymentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/payments/${encodeURIComponent(paymentId)}`,
      { signal },
    );
  }

  createPayment(
    orgId: string,
    payload: CreatePaymentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<PaymentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/payments`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updatePayment(
    orgId: string,
    paymentId: string,
    payload: UpdatePaymentRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<PaymentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/payments/${encodeURIComponent(paymentId)}`,
      payload,
      { signal },
    );
  }

  /* Grading / Belt Promotions (GET list/item, POST, PATCH — DELETE intentionally excluded by API) */
  listGrading(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<BeltPromotionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/grading`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getGradingRecord(orgId: string, gradingId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<BeltPromotionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/grading/${encodeURIComponent(gradingId)}`,
      { signal },
    );
  }

  createGrading(
    orgId: string,
    payload: CreateGradingRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<BeltPromotionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/grading`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateGrading(
    orgId: string,
    gradingId: string,
    payload: UpdateGradingRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<BeltPromotionDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/grading/${encodeURIComponent(gradingId)}`,
      payload,
      { signal },
    );
  }

  /* Announcements (GET list/item, POST, PATCH, DELETE) */
  listAnnouncements(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<AnnouncementDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/announcements`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getAnnouncement(orgId: string, announcementId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<AnnouncementDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/announcements/${encodeURIComponent(announcementId)}`,
      { signal },
    );
  }

  createAnnouncement(
    orgId: string,
    payload: CreateAnnouncementRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<AnnouncementDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/announcements`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateAnnouncement(
    orgId: string,
    announcementId: string,
    payload: UpdateAnnouncementRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<AnnouncementDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/announcements/${encodeURIComponent(announcementId)}`,
      payload,
      { signal },
    );
  }

  deleteAnnouncement(orgId: string, announcementId: string, signal?: AbortSignal) {
    return this.http.delete<DeleteResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/announcements/${encodeURIComponent(announcementId)}`,
      { signal },
    );
  }

  /* Tournaments (GET list/item, POST, PATCH, DELETE) */
  listTournaments(orgId: string, query?: ListQueryParams, signal?: AbortSignal) {
    return this.http.get<PageResponse<TournamentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/tournaments`,
      { signal, query: query as Record<string, string | number | undefined> },
    );
  }

  getTournament(orgId: string, tournamentId: string, signal?: AbortSignal) {
    return this.http.get<ItemResponse<TournamentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/tournaments/${encodeURIComponent(tournamentId)}`,
      { signal },
    );
  }

  createTournament(
    orgId: string,
    payload: CreateTournamentRequest,
    idempotencyKey: string,
    signal?: AbortSignal,
  ) {
    return this.http.post<CreateResponse<TournamentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/tournaments`,
      payload,
      { idempotencyKey, signal },
    );
  }

  updateTournament(
    orgId: string,
    tournamentId: string,
    payload: UpdateTournamentRequest,
    signal?: AbortSignal,
  ) {
    return this.http.patch<ItemResponse<TournamentDto>>(
      `/v1/organizations/${requireOrgId(orgId)}/tournaments/${encodeURIComponent(tournamentId)}`,
      payload,
      { signal },
    );
  }

  deleteTournament(orgId: string, tournamentId: string, signal?: AbortSignal) {
    return this.http.delete<DeleteResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/tournaments/${encodeURIComponent(tournamentId)}`,
      { signal },
    );
  }

  /* Media Proxy Upload & Read (Section 7) */
  uploadMedia(
    orgId: string,
    request: MediaUploadRequest,
    signal?: AbortSignal,
  ) {
    const formData = new FormData();
    formData.append('kind', request.kind);
    formData.append('resourceId', request.resourceId);
    if (request.dojoId) {
      formData.append('dojoId', request.dojoId);
    }
    if (request.fileName) {
      formData.append('file', request.file, request.fileName);
    } else {
      formData.append('file', request.file);
    }

    return this.http.postMultipart<MediaUploadResponse>(
      `/v1/organizations/${requireOrgId(orgId)}/media`,
      formData,
      { signal },
    );
  }

  getMediaBlob(
    orgId: string,
    kind: MediaKind,
    resourceId: string,
    signal?: AbortSignal,
  ) {
    return this.http.getBinary(
      `/v1/organizations/${requireOrgId(orgId)}/media/${encodeURIComponent(kind)}/${encodeURIComponent(resourceId)}`,
      { signal },
    );
  }
}

export interface HttpsApiServiceProviderOptions {
  getAuthenticatedUser?: () => AuthenticatedUserIdentity | null;
}

export function createHttpsApiServiceProvider(
  httpClient: DojoFlowHttpClient,
  providerOptions?: HttpsApiServiceProviderOptions,
): DojoFlowDataService & { readonly endpoints: DojoFlowManagementEndpoints } {
  const endpoints = new DojoFlowManagementEndpoints(httpClient);
  const dojoNameCache = new Map<string, string>();
  let cachedActiveOrgId = '';

  const clearSessionCaches = () => {
    dojoNameCache.clear();
    cachedActiveOrgId = '';
  };

  const resolveOrgId = async (
    explicitOrgId?: string,
    signal?: AbortSignal,
  ): Promise<string> => {
    if (explicitOrgId && explicitOrgId.trim()) {
      const nextOrgId = explicitOrgId.trim();
      if (cachedActiveOrgId && cachedActiveOrgId !== nextOrgId) {
        dojoNameCache.clear();
      }
      cachedActiveOrgId = nextOrgId;
      return cachedActiveOrgId;
    }
    if (cachedActiveOrgId) {
      return cachedActiveOrgId;
    }
    const session = await endpoints.getSession(signal);
    const firstOrg = session.organisations[0];
    if (!firstOrg) {
      throw new DojoFlowApiError({
        status: 403,
        code: 'ACCESS_DENIED',
        message:
          'Authenticated administrator account has no authorised organisations.',
        retryable: false,
      });
    }
    cachedActiveOrgId = firstOrg.id;
    return cachedActiveOrgId;
  };

  const listAllDojoDtos = async (
    orgId: string,
    signal?: AbortSignal,
  ): Promise<DojoDto[]> => {
    const collected: DojoDto[] = [];
    const seenIds = new Set<string>();
    const seenCursors = new Set<string>();
    let cursor: string | undefined = undefined;

    for (let pageIndex = 0; pageIndex < 50; pageIndex += 1) {
      const page = await endpoints.listDojos(
        orgId,
        { limit: 100, cursor },
        signal,
      );
      for (const dojo of page.items) {
        if (!seenIds.has(dojo.id)) {
          seenIds.add(dojo.id);
          collected.push(dojo);
        }
        dojoNameCache.set(dojo.id, dojo.name?.trim() || dojo.id);
      }
      const next = page.nextCursor?.trim() || '';
      if (!next || seenCursors.has(next)) {
        break;
      }
      seenCursors.add(next);
      cursor = next;
    }

    return collected;
  };

  const getDojoNameLookup = async (
    orgId: string,
    signal?: AbortSignal,
  ): Promise<Record<string, string>> => {
    if (dojoNameCache.size === 0) {
      await listAllDojoDtos(orgId, signal);
    }
    return Object.fromEntries(dojoNameCache.entries());
  };

  return {
    mode: 'api',
    endpoints,
    clearSessionCaches,

    async getSessionContext(
      options?: ServiceRequestOptions,
    ): Promise<SessionContext> {
      const session = await endpoints.getSession(options?.signal);
      const firstOrgId = session.organisations[0]?.id ?? '';
      if (!firstOrgId) {
        throw new DojoFlowApiError({
          status: 403,
          code: 'ACCESS_DENIED',
          message:
            'Your account is authenticated, but no authorised DojoFLOW organisation is linked to it.',
          retryable: false,
        });
      }
      if (cachedActiveOrgId && cachedActiveOrgId !== firstOrgId) {
        dojoNameCache.clear();
      }
      cachedActiveOrgId = firstOrgId;

      let orgDto: OrganizationDto | undefined;
      try {
        const orgRes = await endpoints.getOrganization(
          firstOrgId,
          options?.signal,
        );
        orgDto = orgRes.item;
      } catch {
        // Keep session usable even if optional detail lookup fails
      }

      const authUser = providerOptions?.getAuthenticatedUser?.() ?? null;
      const activeAdmin = mapSessionToAdminProfile(session, orgDto, authUser);
      return {
        adminProfiles: [activeAdmin],
        activeAdmin,
        organisations: session.organisations,
        activeOrgId: firstOrgId,
      };
    },

    async getOrganisation(orgId?: string, options?: ServiceRequestOptions) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const response = await endpoints.getOrganization(
        resolvedOrgId,
        options?.signal,
      );
      return mapOrganizationDtoToViewModel(
        response.item,
        httpClient.getBaseUrl(),
      );
    },

    async getDojos(orgId?: string, options?: ServiceRequestOptions) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const page = await endpoints.listDojos(
        resolvedOrgId,
        {
          limit: clampLimit(options?.limit ?? 100),
          cursor: options?.cursor,
          status: options?.status,
        },
        options?.signal,
      );

      for (const d of page.items) {
        dojoNameCache.set(d.id, d.name?.trim() || d.id);
      }

      return {
        items: page.items.map((dto) =>
          mapDojoDtoToViewModel(dto, httpClient.getBaseUrl()),
        ),
        nextCursor: page.nextCursor,
      };
    },

    /**
     * Notifications endpoint is not part of the implemented HTTPS Management API.
     * Returns an empty list in API mode without mixing demo notifications.
     */
    async getNotifications(): Promise<NotificationItem[]> {
      return [];
    },

    async getDashboardSnapshot(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ): Promise<DashboardSnapshot> {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const query = buildListQuery(selectedDojoId, {
        ...options,
        limit: options?.limit ?? 50,
      });

      const [
        dashboard,
        allDojos,
        schedulesPage,
        attendancePage,
        paymentsPage,
        gradingPage,
        tournamentsPage,
      ] = await Promise.all([
        endpoints.getDashboard(resolvedOrgId, options?.signal),
        listAllDojoDtos(resolvedOrgId, options?.signal),
        endpoints.listSchedules(resolvedOrgId, query, options?.signal),
        endpoints.listAttendance(resolvedOrgId, query, options?.signal),
        endpoints.listPayments(resolvedOrgId, query, options?.signal),
        endpoints.listGrading(resolvedOrgId, query, options?.signal),
        endpoints.listTournaments(resolvedOrgId, query, options?.signal),
      ]);

      const selectedDojoName =
        selectedDojoId === 'all'
          ? 'All Dojos'
          : dojoNameCache.get(selectedDojoId) ?? 'All Dojos';

      return mapDashboardDtosToSnapshot({
        selectedDojoId,
        selectedDojoName,
        dashboard,
        dojos: allDojos,
        schedules: schedulesPage.items,
        attendanceSessions: attendancePage.items,
        payments: paymentsPage.items,
        gradings: gradingPage.items,
        tournaments: tournamentsPage.items,
        apiBaseUrl: httpClient.getBaseUrl(),
      });
    },

    async getStudents(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listStudents(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) =>
          mapStudentDtoToViewModel(dto, dojoNames, httpClient.getBaseUrl()),
        ),
        nextCursor: page.nextCursor,
      };
    },

    async getInstructors(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listInstructors(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) =>
          mapInstructorDtoToViewModel(dto, dojoNames),
        ),
        nextCursor: page.nextCursor,
      };
    },

    async getSchedules(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listSchedules(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) => mapScheduleDtoToViewModel(dto, dojoNames)),
        nextCursor: page.nextCursor,
      };
    },

    async getAttendance(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const page = await endpoints.listAttendance(
        resolvedOrgId,
        buildListQuery(selectedDojoId, options),
        options?.signal,
      );

      return {
        items: mapAttendanceSessionsToDailyPoints(page.items),
        nextCursor: page.nextCursor,
      };
    },

    async getFeeLedger(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listPayments(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) => mapPaymentDtoToViewModel(dto, dojoNames)),
        nextCursor: page.nextCursor,
      };
    },

    async getGrading(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listGrading(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) =>
          mapBeltPromotionDtoToViewModel(dto, dojoNames),
        ),
        nextCursor: page.nextCursor,
      };
    },

    async getTournaments(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listTournaments(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) =>
          mapTournamentDtoToViewModel(dto, dojoNames, httpClient.getBaseUrl()),
        ),
        nextCursor: page.nextCursor,
      };
    },

    async getAnnouncements(
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      const [page, dojoNames] = await Promise.all([
        endpoints.listAnnouncements(
          resolvedOrgId,
          buildListQuery(selectedDojoId, options),
          options?.signal,
        ),
        getDojoNameLookup(resolvedOrgId, options?.signal),
      ]);

      return {
        items: page.items.map((dto) =>
          mapAnnouncementDtoToViewModel(dto, dojoNames),
        ),
        nextCursor: page.nextCursor,
      };
    },

    async getReport(
      reportType: ReportType,
      selectedDojoId: string,
      orgId?: string,
      options?: ServiceRequestOptions,
    ): Promise<ReportResponse<ApiRecord>> {
      const resolvedOrgId = await resolveOrgId(orgId, options?.signal);
      return endpoints.getReport(
        resolvedOrgId,
        reportType,
        {
          limit: clampLimit(options?.limit),
          cursor: options?.cursor,
          dojoId:
            selectedDojoId && selectedDojoId !== 'all'
              ? selectedDojoId
              : undefined,
        },
        options?.signal,
      );
    },

    /**
     * Loads resource images strictly through the authenticated HTTPS Management API
     * media proxy (`/v1/organizations/:orgId/media/:kind/:resourceId`).
     * Never sends Firebase ID tokens to external origins or direct Storage URLs.
     */
    async fetchMediaBlob(
      mediaUrlOrPath: string,
      signal?: AbortSignal,
    ): Promise<Blob | null> {
      const trimmed = mediaUrlOrPath.trim();
      if (!trimmed) return null;

      let relativePath = '';
      if (trimmed.startsWith('/v1/')) {
        relativePath = trimmed;
      } else {
        const base = httpClient.getBaseUrl();
        if (base && trimmed.startsWith(`${base}/v1/`)) {
          relativePath = trimmed.slice(base.length);
        } else {
          return null;
        }
      }

      if (
        relativePath.includes('..') ||
        !/^\/v1\/organizations\/[^/?#]+\/media\/[^/?#]+\/[^/?#]+$/.test(
          relativePath,
        )
      ) {
        return null;
      }

      try {
        return await httpClient.getBinary(relativePath, { signal });
      } catch (err) {
        if (
          err instanceof DojoFlowApiError &&
          (err.status === 404 ||
            err.code === 'MEDIA_UNAVAILABLE' ||
            err.code === 'NOT_FOUND')
        ) {
          return null;
        }
        throw err;
      }
    },

    async updateOrganisation(
      orgId: string,
      payload: UpdateOrganizationRequest,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const allowedKeys: ReadonlyArray<keyof UpdateOrganizationRequest> = [
        'name',
        'shortName',
        'martialArtStyle',
        'country',
        'language',
        'contactEmail',
        'contactPhone',
        'topSenseiName',
        'address',
        'city',
        'state',
        'website',
        'description',
        'dateOfEstablishment',
        'affiliation',
        'announcementGreeting',
        'announcementClosing',
        'defaultUniform',
        'defaultItemsToBring',
        'currency',
      ];
      const sanitized: UpdateOrganizationRequest = {};
      for (const key of allowedKeys) {
        const value = payload[key];
        if (value !== undefined && value !== null) {
          sanitized[key] = value;
        }
      }
      if (Object.keys(sanitized).length === 0) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'No organisation profile changes were provided to update.',
          retryable: false,
        });
      }

      const response = await endpoints.updateOrganization(
        resolvedOrgId,
        sanitized,
        signal,
      );
      return mapOrganizationDtoToViewModel(
        response.item,
        httpClient.getBaseUrl(),
      );
    },

    async createDojo(
      orgId: string,
      payload: CreateDojoRequest,
      idempotencyKey: string,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const trimmedName = payload.name?.trim() ?? '';
      if (!trimmedName) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Dojo name is required.',
          retryable: false,
        });
      }

      const allowedKeys: ReadonlyArray<keyof CreateDojoRequest> = [
        'name',
        'shortName',
        'address',
        'locality',
        'city',
        'cityCode',
        'state',
        'country',
        'postalCode',
        'contactNumber',
        'email',
        'assignedShihanUids',
        'openingDate',
        'status',
        'monthlyFee',
        'quarterlyFee',
        'halfYearlyFee',
        'annuallyFee',
      ];
      const sanitized: CreateDojoRequest = { name: trimmedName };
      const sanitizedRecord: Record<string, unknown> = { name: trimmedName };
      for (const key of allowedKeys) {
        if (key === 'name') continue;
        const value = payload[key];
        if (value !== undefined && value !== null) {
          sanitizedRecord[key] = value;
        }
      }
      Object.assign(sanitized, sanitizedRecord);

      const response = await endpoints.createDojo(
        resolvedOrgId,
        sanitized,
        idempotencyKey,
        signal,
      );
      dojoNameCache.set(
        response.item.id,
        response.item.name?.trim() || response.item.id,
      );
      return {
        item: mapDojoDtoToViewModel(response.item, httpClient.getBaseUrl()),
        replayed: Boolean(response.replayed),
      };
    },

    async updateDojo(
      orgId: string,
      dojoId: string,
      payload: UpdateDojoRequest,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const trimmedDojoId = dojoId?.trim();
      if (!trimmedDojoId) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'A valid dojo ID is required.',
          retryable: false,
        });
      }

      const allowedKeys: ReadonlyArray<keyof UpdateDojoRequest> = [
        'name',
        'shortName',
        'address',
        'locality',
        'city',
        'cityCode',
        'state',
        'country',
        'postalCode',
        'contactNumber',
        'email',
        'assignedShihanUids',
        'openingDate',
        'status',
        'monthlyFee',
        'quarterlyFee',
        'halfYearlyFee',
        'annuallyFee',
      ];
      const sanitizedRecord: Record<string, unknown> = {};
      for (const key of allowedKeys) {
        const value = payload[key];
        if (value !== undefined && value !== null) {
          sanitizedRecord[key] = value;
        }
      }
      const sanitized: UpdateDojoRequest = sanitizedRecord as UpdateDojoRequest;
      if (Object.keys(sanitized).length === 0) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'No dojo changes were provided to update.',
          retryable: false,
        });
      }

      const response = await endpoints.updateDojo(
        resolvedOrgId,
        trimmedDojoId,
        sanitized,
        signal,
      );
      dojoNameCache.set(
        response.item.id,
        response.item.name?.trim() || response.item.id,
      );
      return mapDojoDtoToViewModel(response.item, httpClient.getBaseUrl());
    },

    async uploadMedia(
      orgId: string,
      request: MediaUploadRequest,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const response = await endpoints.uploadMedia(
        resolvedOrgId,
        request,
        signal,
      );
      return response.item;
    },

    async getStudent(
      orgId: string,
      studentId: string,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const trimmedStudentId = studentId?.trim();
      if (!trimmedStudentId) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'A valid student ID is required.',
          retryable: false,
        });
      }
      const [response, dojoNames] = await Promise.all([
        endpoints.getStudent(resolvedOrgId, trimmedStudentId, signal),
        getDojoNameLookup(resolvedOrgId, signal),
      ]);
      return mapStudentDtoToViewModel(
        response.item,
        dojoNames,
        httpClient.getBaseUrl(),
      );
    },

    async createStudent(
      orgId: string,
      payload: CreateStudentRequest,
      idempotencyKey: string,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const trimmedDojoId = payload.dojoId?.trim() ?? '';
      const trimmedFullName = payload.fullName?.trim() ?? '';
      const trimmedBelt = payload.currentBelt?.trim() ?? '';

      if (!trimmedDojoId) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'A dojo assignment is required to register a student.',
          retryable: false,
        });
      }
      if (!trimmedFullName) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Student full name is required.',
          retryable: false,
        });
      }
      if (!trimmedBelt) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'Current belt is required.',
          retryable: false,
        });
      }

      // Strictly allowlisted student fields for Milestone 2:
      // - Never sends server-managed rollNumber or photoUrl.
      // - Preserves managingDojoId without editing in Milestone 2.
      const allowedKeys: ReadonlyArray<keyof CreateStudentRequest> = [
        'dojoId',
        'fullName',
        'currentBelt',
        'gender',
        'dateOfBirth',
        'age',
        'fatherName',
        'motherName',
        'parentGuardianName',
        'parentGuardianMobile',
        'studentMobile',
        'email',
        'address',
        'locality',
        'city',
        'state',
        'country',
        'postalCode',
        'admissionDate',
        'trainingType',
        'trainingMode',
        'batchClass',
        'trainingAddress',
        'trainingLocation',
        'onlineMeetingInfo',
        'studentDesignation',
        'emergencyContact',
        'notes',
        'feePlan',
        'status',
        'leavingDate',
        'leavingReason',
      ];

      const sanitizedRecord: Record<string, unknown> = {
        dojoId: trimmedDojoId,
        fullName: trimmedFullName,
        currentBelt: trimmedBelt,
      };
      for (const key of allowedKeys) {
        if (key === 'dojoId' || key === 'fullName' || key === 'currentBelt') {
          continue;
        }
        const value = payload[key];
        if (value !== undefined && value !== null) {
          sanitizedRecord[key] = value;
        }
      }
      const sanitized: CreateStudentRequest =
        sanitizedRecord as unknown as CreateStudentRequest;

      const [response, dojoNames] = await Promise.all([
        endpoints.createStudent(
          resolvedOrgId,
          sanitized,
          idempotencyKey,
          signal,
        ),
        getDojoNameLookup(resolvedOrgId, signal),
      ]);

      return {
        item: mapStudentDtoToViewModel(
          response.item,
          dojoNames,
          httpClient.getBaseUrl(),
        ),
        replayed: Boolean(response.replayed),
      };
    },

    async updateStudent(
      orgId: string,
      studentId: string,
      payload: UpdateStudentRequest,
      signal?: AbortSignal,
    ) {
      const resolvedOrgId = await resolveOrgId(orgId, signal);
      const trimmedStudentId = studentId?.trim();
      if (!trimmedStudentId) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'A valid student ID is required.',
          retryable: false,
        });
      }

      // Strictly allowlisted student PATCH keys for Milestone 2:
      // - Preserves server-managed rollNumber and photoUrl.
      // - Excludes managingDojoId from Milestone 2 edits per backend validation rule.
      const allowedKeys: ReadonlyArray<keyof UpdateStudentRequest> = [
        'dojoId',
        'fullName',
        'currentBelt',
        'gender',
        'dateOfBirth',
        'age',
        'fatherName',
        'motherName',
        'parentGuardianName',
        'parentGuardianMobile',
        'studentMobile',
        'email',
        'address',
        'locality',
        'city',
        'state',
        'country',
        'postalCode',
        'admissionDate',
        'trainingType',
        'trainingMode',
        'batchClass',
        'trainingAddress',
        'trainingLocation',
        'onlineMeetingInfo',
        'studentDesignation',
        'emergencyContact',
        'notes',
        'feePlan',
        'status',
        'leavingDate',
        'leavingReason',
      ];

      const sanitizedRecord: Record<string, unknown> = {};
      for (const key of allowedKeys) {
        const value = payload[key];
        if (value !== undefined && value !== null) {
          sanitizedRecord[key] = value;
        }
      }
      const sanitized: UpdateStudentRequest =
        sanitizedRecord as UpdateStudentRequest;

      if (Object.keys(sanitized).length === 0) {
        throw new DojoFlowApiError({
          status: 422,
          code: 'VALIDATION_ERROR',
          message: 'No student changes were provided to update.',
          retryable: false,
        });
      }

      const [response, dojoNames] = await Promise.all([
        endpoints.updateStudent(
          resolvedOrgId,
          trimmedStudentId,
          sanitized,
          signal,
        ),
        getDojoNameLookup(resolvedOrgId, signal),
      ]);

      return mapStudentDtoToViewModel(
        response.item,
        dojoNames,
        httpClient.getBaseUrl(),
      );
    },
  };
}
