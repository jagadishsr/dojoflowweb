import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckSquare,
  Edit3,
  Info,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { DojoFlowDataMode, DojoFlowRuntimeConfig } from '../../config/env';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import {
  formatMutationError,
  MutationErrorState,
} from '../../hooks/useIdempotentSubmit';
import { DojoFlowDataService } from '../../services/types';
import {
  ApiRecord,
  Currency,
  ListStatusFilter,
  ReportResponse,
  ReportType,
  UpdateStudentRequest,
} from '../../types/api';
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
  NavigationModuleId,
  Organisation,
  StudentRecord,
} from '../../types/viewModels';
import { AuthenticatedApiImage } from '../ui/AuthenticatedApiImage';
import { BeltIndicator } from '../ui/BeltIndicator';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { EmptyState } from '../ui/EmptyState';
import { SectionCard } from '../ui/SectionCard';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ErrorState, TableLoadingSkeleton } from '../ui/StateViews';
import { ToastBanner, ToastMessage } from '../ui/ToastBanner';
import {
  formatCurrencyAmount,
  formatDateDDMMMYYYY,
  formatIndianNumber,
} from '../../utils/formatters';
import {
  ANDROID_APP_LANGUAGES,
  SETTINGS_SUPPORTED_CURRENCIES,
  WHATSAPP_TEMPLATE_FALLBACKS,
} from '../../utils/validation';
import { fetchAllSchedules } from '../../utils/attendanceLookup';
import { ClassScheduleFormDrawer } from './ClassScheduleFormDrawer';
import { DojoFormDrawer } from './DojoFormDrawer';
import { OrganisationSettingsDrawer } from './OrganisationSettingsDrawer';
import { PublishNoticeDrawer } from './PublishNoticeDrawer';
import { RecordPaymentDrawer } from './RecordPaymentDrawer';
import { SessionAttendanceDrawer } from './SessionAttendanceDrawer';
import { StudentArchiveDialog } from './StudentArchiveDialog';
import { StudentFormDrawer } from './StudentFormDrawer';
import { TournamentFormDrawer } from './TournamentFormDrawer';
import { WeeklyScheduleDrawer } from './WeeklyScheduleDrawer';
import { WhatsAppTemplateDrawer } from './WhatsAppTemplateDrawer';

interface ModuleScreenProps {
  moduleId: Exclude<NavigationModuleId, 'dashboard'>;
  service: DojoFlowDataService;
  runtimeConfig: DojoFlowRuntimeConfig;
  organisation: Organisation;
  activeOrgId: string;
  dataMode: DojoFlowDataMode;
  currentAdmin: AdminProfile;
  dojos: Dojo[];
  selectedDojoId: string;
  mediaVersion?: number;
  onDataMutated?: (options?: { mediaChanged?: boolean }) => Promise<void> | void;
  onSelectDojo: (dojoId: string) => void;
  onBackToDashboard: () => void;
  onReauthenticate?: () => void;
  onSignOut?: () => void;
  onOpenLiveSignIn?: () => void;
}

interface ModulePayload {
  students?: StudentRecord[];
  instructors?: InstructorRecord[];
  schedules?: ClassSession[];
  schedulesComplete?: boolean;
  attendance?: AttendanceDailyPoint[];
  feeLedger?: FeeLedgerItem[];
  grading?: GradingOrTournamentEvent[];
  tournaments?: GradingOrTournamentEvent[];
  announcements?: AnnouncementRecord[];
  dashboardSnapshot?: DashboardSnapshot;
  report?: ReportResponse<ApiRecord>;
  nextCursor: string | null;
}

const REPORT_TYPE_OPTIONS: { value: ReportType; label: string }[] = [
  { value: 'students', label: 'Students' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'fees', label: 'Fees' },
  { value: 'grading', label: 'Grading' },
  { value: 'events', label: 'Events' },
];

const REPORT_COLUMNS: Record<ReportType, { key: string; label: string }[]> = {
  students: [
    { key: 'fullName', label: 'Student' },
    { key: 'rollNumber', label: 'Roll No.' },
    { key: 'currentBelt', label: 'Belt' },
    { key: 'feePlan', label: 'Fee Plan' },
    { key: 'status', label: 'Status' },
  ],
  attendance: [
    { key: 'date', label: 'Date' },
    { key: 'title', label: 'Session' },
    { key: 'instructorName', label: 'Instructor' },
    { key: 'presentStudentIds', label: 'Present' },
    { key: 'totalStudents', label: 'Total' },
  ],
  fees: [
    { key: 'receiptNumber', label: 'Receipt' },
    { key: 'studentName', label: 'Student' },
    { key: 'feePeriod', label: 'Period' },
    { key: 'paymentMethod', label: 'Method' },
    { key: 'amount', label: 'Amount' },
  ],
  grading: [
    { key: 'promotionDate', label: 'Date' },
    { key: 'studentName', label: 'Student' },
    { key: 'previousBelt', label: 'From Belt' },
    { key: 'newBelt', label: 'New Belt' },
    { key: 'examinerName', label: 'Examiner' },
  ],
  events: [
    { key: 'date', label: 'Date' },
    { key: 'name', label: 'Tournament' },
    { key: 'venue', label: 'Venue' },
    { key: 'organizer', label: 'Organizer' },
    { key: 'status', label: 'Status' },
  ],
};

function formatReportCellValue(
  key: string,
  value: unknown,
  currencySymbol: string,
): string {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'amount' && typeof value === 'number') {
    return formatCurrencyAmount(value, currencySymbol);
  }
  if (Array.isArray(value)) {
    return `${formatIndianNumber(value.length)}`;
  }
  if (
    typeof value === 'object' &&
    '_seconds' in (value as Record<string, unknown>) &&
    typeof (value as { _seconds?: unknown })._seconds === 'number'
  ) {
    return formatDateDDMMMYYYY(
      new Date((value as { _seconds: number })._seconds * 1000),
    );
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export const ModuleScreen: React.FC<ModuleScreenProps> = ({
  moduleId,
  service,
  runtimeConfig,
  organisation,
  activeOrgId,
  dataMode,
  currentAdmin,
  dojos,
  selectedDojoId,
  mediaVersion = 0,
  onDataMutated,
  onSelectDojo,
  onBackToDashboard,
  onReauthenticate,
  onSignOut,
  onOpenLiveSignIn,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [beltFilter, setBeltFilter] = useState<string>('All');
  const [selectedReportType, setSelectedReportType] =
    useState<ReportType>('students');

  // Milestone 1 administration UI state (strictly disabled in Demo Mode)
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [orgDrawerOpen, setOrgDrawerOpen] = useState(false);
  const [dojoDrawer, setDojoDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    dojo: Dojo | null;
  }>({ open: false, mode: 'create', dojo: null });
  const [archiveTarget, setArchiveTarget] = useState<Dojo | null>(null);
  const [archiveSubmitting, setArchiveSubmitting] = useState(false);
  const [archiveError, setArchiveError] = useState<MutationErrorState | null>(
    null,
  );

  // Milestone 2 student administration UI state (strictly disabled in Demo Mode)
  const [studentDrawer, setStudentDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    student: StudentRecord | null;
  }>({ open: false, mode: 'create', student: null });
  const [studentArchiveTarget, setStudentArchiveTarget] =
    useState<StudentRecord | null>(null);
  const [studentArchiveSubmitting, setStudentArchiveSubmitting] =
    useState(false);
  const [studentArchiveError, setStudentArchiveError] =
    useState<MutationErrorState | null>(null);

  // Android Form Parity drawers & Settings immediate-selection controls (strictly disabled in Demo Mode)
  const [whatsAppDrawerOpen, setWhatsAppDrawerOpen] = useState(false);
  const [quickSettingSaving, setQuickSettingSaving] = useState<
    'language' | 'currency' | null
  >(null);
  const [quickSettingError, setQuickSettingError] = useState<string | null>(
    null,
  );
  const [tournamentDrawer, setTournamentDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    tournament: GradingOrTournamentEvent | null;
  }>({ open: false, mode: 'create', tournament: null });
  const [scheduleDrawer, setScheduleDrawer] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    schedule: ClassSession | null;
  }>({ open: false, mode: 'create', schedule: null });
  const [weeklyDrawerOpen, setWeeklyDrawerOpen] = useState(false);
  const [noticeDrawerOpen, setNoticeDrawerOpen] = useState(false);
  const [attendanceDrawer, setAttendanceDrawer] = useState<{
    open: boolean;
    schedule: ClassSession | null;
  }>({ open: false, schedule: null });
  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);

  const canManageLiveRecords =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.updateOrganisation && service.createDojo && service.updateDojo);

  const canManageStudents =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createStudent && service.updateStudent);

  const canManageTournaments =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createTournament && service.updateTournament);

  const canManageSchedules =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createSchedule && service.updateSchedule);

  const canPublishNotices =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createAnnouncement);

  const canMarkAttendance =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createAttendance && service.updateAttendance);

  const canRecordPayments =
    dataMode === 'api' &&
    Boolean(activeOrgId) &&
    Boolean(service.createPayment);

  const showSuccessToast = (title: string, detail?: string) => {
    setToast({ id: Date.now(), tone: 'success', title, detail });
  };

  const handleQuickOrgPreferenceChange = async (
    kind: 'language' | 'currency',
    value: string,
  ) => {
    if (
      !canManageLiveRecords ||
      !service.updateOrganisation ||
      quickSettingSaving !== null
    ) {
      return;
    }
    const current =
      kind === 'language'
        ? (organisation.rawProfile?.language ?? 'English').trim()
        : organisation.currencyCode.trim();
    if (current === value) return;

    setQuickSettingSaving(kind);
    setQuickSettingError(null);
    try {
      await service.updateOrganisation(
        activeOrgId,
        kind === 'language'
          ? { language: value }
          : { currency: value as Currency },
      );
      await onDataMutated?.();
      showSuccessToast(
        kind === 'language'
          ? `Language updated to ${value}.`
          : `Operational currency updated to ${value}.`,
      );
    } catch (err: unknown) {
      setQuickSettingError(formatMutationError(err).message);
    } finally {
      setQuickSettingSaving(null);
    }
  };

  const handleConfirmDojoStatusToggle = async () => {
    if (
      !archiveTarget ||
      !canManageLiveRecords ||
      !service.updateDojo ||
      archiveSubmitting
    ) {
      return;
    }
    const isCurrentlyInactive =
      archiveTarget.apiStatus === 'inactive' ||
      archiveTarget.status === 'Inactive';
    const nextStatus = isCurrentlyInactive ? 'active' : 'inactive';

    setArchiveSubmitting(true);
    setArchiveError(null);
    try {
      const updated = await service.updateDojo(activeOrgId, archiveTarget.id, {
        status: nextStatus,
      });
      await onDataMutated?.();
      showSuccessToast(
        nextStatus === 'inactive'
          ? `Dojo "${updated.name}" archived.`
          : `Dojo "${updated.name}" reactivated.`,
        nextStatus === 'inactive'
          ? 'Historical student, attendance, and payment records remain intact.'
          : 'Branch is now active and operating.',
      );
      setArchiveTarget(null);
    } catch (err: unknown) {
      setArchiveError(formatMutationError(err));
    } finally {
      setArchiveSubmitting(false);
    }
  };

  // Map UI filter to exact server-supported `status` query params in API mode
  const apiStatusFilter: ListStatusFilter | undefined = useMemo(() => {
    if (dataMode !== 'api' || statusFilter === 'All') return undefined;
    if (
      moduleId === 'students' &&
      (statusFilter === 'active' || statusFilter === 'inactive')
    ) {
      return statusFilter;
    }
    if (
      moduleId === 'instructors' &&
      (statusFilter === 'active' ||
        statusFilter === 'invited' ||
        statusFilter === 'disabled' ||
        statusFilter === 'revoked')
    ) {
      return statusFilter;
    }
    if (
      moduleId === 'events' &&
      (statusFilter === 'upcoming' || statusFilter === 'completed')
    ) {
      return statusFilter;
    }
    return undefined;
  }, [dataMode, moduleId, statusFilter]);

  const scopeKey = `${moduleId}:${selectedDojoId}:${apiStatusFilter ?? 'all'}:${
    moduleId === 'reports' ? selectedReportType : ''
  }`;
  const [pagination, setPagination] = useState<{
    scopeKey: string;
    cursorStack: Array<string | undefined>;
    pageIndex: number;
  }>({
    scopeKey,
    cursorStack: [undefined],
    pageIndex: 0,
  });

  // Synchronously reset cursor stack on the exact render pass where scope changes
  const activeCursorStack =
    pagination.scopeKey === scopeKey ? pagination.cursorStack : [undefined];
  const activePageIndex =
    pagination.scopeKey === scopeKey ? pagination.pageIndex : 0;
  const cursor = activeCursorStack[activePageIndex];

  const goToFirstPage = () => {
    setPagination({ scopeKey, cursorStack: [undefined], pageIndex: 0 });
  };

  const goToPreviousPage = () => {
    if (activePageIndex <= 0) return;
    setPagination({
      scopeKey,
      cursorStack: activeCursorStack,
      pageIndex: activePageIndex - 1,
    });
  };

  const goToNextPage = (nextCursor: string) => {
    const nextStack = [
      ...activeCursorStack.slice(0, activePageIndex + 1),
      nextCursor,
    ];
    setPagination({
      scopeKey,
      cursorStack: nextStack,
      pageIndex: activePageIndex + 1,
    });
  };

  const meta = useMemo(
    () => NAVIGATION_ITEMS.find((item) => item.id === moduleId)!,
    [moduleId],
  );

  const selectedDojoName = useMemo(() => {
    if (selectedDojoId === 'all') return `All Dojos (${dojos.length})`;
    return dojos.find((d) => d.id === selectedDojoId)?.name ?? 'All Dojos';
  }, [dojos, selectedDojoId]);

  const moduleState = useAsyncResource<ModulePayload>(
    async (signal) => {
      const opts = { signal, cursor, limit: 50, status: apiStatusFilter };
      switch (moduleId) {
        case 'dojos':
          return { nextCursor: null };
        case 'students': {
          const page = await service.getStudents(
            selectedDojoId,
            activeOrgId,
            opts,
          );
          return { students: page.items, nextCursor: page.nextCursor };
        }
        case 'instructors': {
          const page = await service.getInstructors(
            selectedDojoId,
            activeOrgId,
            opts,
          );
          return { instructors: page.items, nextCursor: page.nextCursor };
        }
        case 'schedules': {
          const page = await service.getSchedules(
            selectedDojoId,
            activeOrgId,
            { signal, cursor, limit: 50 },
          );
          return { schedules: page.items, nextCursor: page.nextCursor };
        }
        case 'attendance': {
          const loadAllSchedules = service.getAllSchedulesInScope
            ? service.getAllSchedulesInScope(selectedDojoId, activeOrgId, {
                signal,
              })
            : fetchAllSchedules(
                (pageCursor, pageLimit) =>
                  service.getSchedules(selectedDojoId, activeOrgId, {
                    signal,
                    cursor: pageCursor,
                    limit: pageLimit,
                  }),
                { pageSize: 100, signal },
              );
          const [page, schedulesResult] = await Promise.all([
            service.getAttendance(selectedDojoId, activeOrgId, {
              signal,
              cursor,
              limit: 50,
            }),
            loadAllSchedules,
          ]);
          return {
            attendance: page.items,
            schedules: schedulesResult.items,
            schedulesComplete: schedulesResult.complete,
            nextCursor: page.nextCursor,
          };
        }
        case 'fees': {
          const [page, snapshot] = await Promise.all([
            service.getFeeLedger(selectedDojoId, activeOrgId, {
              signal,
              cursor,
              limit: 50,
            }),
            service.getDashboardSnapshot(selectedDojoId, activeOrgId, {
              signal,
            }),
          ]);
          return {
            feeLedger: page.items,
            dashboardSnapshot: snapshot,
            nextCursor: page.nextCursor,
          };
        }
        case 'grading': {
          const page = await service.getGrading(selectedDojoId, activeOrgId, {
            signal,
            cursor,
            limit: 50,
          });
          return { grading: page.items, nextCursor: page.nextCursor };
        }
        case 'events': {
          const page = await service.getTournaments(
            selectedDojoId,
            activeOrgId,
            opts,
          );
          return { tournaments: page.items, nextCursor: page.nextCursor };
        }
        case 'announcements': {
          const page = await service.getAnnouncements(
            selectedDojoId,
            activeOrgId,
            { signal, cursor, limit: 50 },
          );
          return { announcements: page.items, nextCursor: page.nextCursor };
        }
        case 'reports': {
          if (dataMode === 'api') {
            const [snapshot, report] = await Promise.all([
              service.getDashboardSnapshot(selectedDojoId, activeOrgId, {
                signal,
              }),
              service.getReport(selectedReportType, selectedDojoId, activeOrgId, {
                signal,
                cursor,
                limit: 50,
              }),
            ]);
            return {
              dashboardSnapshot: snapshot,
              report,
              nextCursor: report.nextCursor,
            };
          }
          const snapshot = await service.getDashboardSnapshot(
            selectedDojoId,
            activeOrgId,
            { signal },
          );
          return { dashboardSnapshot: snapshot, nextCursor: null };
        }
        case 'settings':
          return { nextCursor: null };
      }
    },
    [
      service,
      dataMode,
      moduleId,
      selectedDojoId,
      activeOrgId,
      cursor,
      apiStatusFilter,
      selectedReportType,
    ],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const handleConfirmStudentStatusToggle = async (
    payload: UpdateStudentRequest,
  ) => {
    if (
      !studentArchiveTarget ||
      !canManageStudents ||
      !service.updateStudent ||
      studentArchiveSubmitting
    ) {
      return;
    }
    const isArchiving = payload.status === 'inactive';

    setStudentArchiveSubmitting(true);
    setStudentArchiveError(null);
    try {
      const updated = await service.updateStudent(
        activeOrgId,
        studentArchiveTarget.id,
        payload,
      );
      await onDataMutated?.();
      moduleState.retry();
      showSuccessToast(
        isArchiving
          ? `Student "${updated.name}" archived.`
          : `Student "${updated.name}" reactivated.`,
        isArchiving
          ? 'Historical attendance, payment receipts, and belt promotions remain intact.'
          : 'Student status restored to Active. Leaving history remains preserved unless cleared in Edit.',
      );
      setStudentArchiveTarget(null);
    } catch (err: unknown) {
      setStudentArchiveError(formatMutationError(err));
    } finally {
      setStudentArchiveSubmitting(false);
    }
  };

  const renderPaginationFooter = (
    nextCursor: string | null,
    scopeHint?: string,
  ) => {
    const hasPagination = Boolean(nextCursor) || activePageIndex > 0;
    if (!hasPagination && !scopeHint) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDE8DE] bg-[#FAF8F4]/70 px-6 py-3.5 sm:px-7">
        <span className="text-[12.5px] text-[#787268]">
          {scopeHint ?? 'Cursor-paginated records (max 50 per page)'}
          {hasPagination ? ` · Page ${activePageIndex + 1}` : ''}
        </span>
        {hasPagination && (
          <div className="flex items-center gap-4">
            {activePageIndex > 1 && (
              <button
                type="button"
                disabled={moduleState.loading}
                onClick={goToFirstPage}
                className="text-[13px] font-semibold text-[#534F49] hover:text-[#171614] disabled:opacity-50 cursor-pointer"
              >
                First page
              </button>
            )}
            {activePageIndex > 0 && (
              <button
                type="button"
                disabled={moduleState.loading}
                onClick={goToPreviousPage}
                className="text-[13px] font-semibold text-[#534F49] hover:text-[#171614] disabled:opacity-50 cursor-pointer"
              >
                Previous page
              </button>
            )}
            {nextCursor && (
              <button
                type="button"
                disabled={moduleState.loading}
                onClick={() => goToNextPage(nextCursor)}
                className="text-[13px] font-semibold text-[#B92922] hover:text-[#911E19] disabled:opacity-50 cursor-pointer"
              >
                {moduleState.loading ? 'Loading...' : 'Next page'}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderModuleBody = () => {
    if (moduleState.error) {
      return (
        <ErrorState
          error={moduleState.error}
          onRetry={moduleState.retry}
          onReauthenticate={onReauthenticate}
          onSignOut={onSignOut}
        />
      );
    }

    if (moduleState.loading && !moduleState.data) {
      return <TableLoadingSkeleton />;
    }

    const payload = moduleState.data;

    switch (moduleId) {
      case 'dojos': {
        const rows = dojos.filter((d) => {
          const isInactive =
            d.apiStatus === 'inactive' || d.status === 'Inactive';
          const matchesStatus =
            statusFilter === 'All' ||
            (statusFilter === 'active' ? !isInactive : isInactive);
          const matchesScope =
            selectedDojoId === 'all' || d.id === selectedDojoId;
          const matchesQuery =
            !normalizedQuery ||
            d.name.toLowerCase().includes(normalizedQuery) ||
            d.code.toLowerCase().includes(normalizedQuery) ||
            d.leadInstructor.toLowerCase().includes(normalizedQuery) ||
            d.cityArea.toLowerCase().includes(normalizedQuery);
          return matchesStatus && matchesScope && matchesQuery;
        });

        return (
          <SectionCard
            title="Federation Dojos"
            subtitle={
              dataMode === 'demo'
                ? `DEMO DATA · ${rows.length} preview branches (read-only)`
                : `${rows.length} branch records in current view`
            }
            noPadding
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                <SegmentedControl
                  ariaLabel="Filter dojos by status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'All', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Archived' },
                  ]}
                />
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787268]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter dojos..."
                    className="h-10 w-48 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] pl-9 pr-3 text-[13.5px] text-[#171614] placeholder:text-[#8E877D] focus:border-[#171614] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={!canManageLiveRecords}
                  title={
                    canManageLiveRecords
                      ? 'Create a new dojo branch'
                      : 'Sign in with Live API mode to create dojos'
                  }
                  onClick={() =>
                    setDojoDrawer({ open: true, mode: 'create', dojo: null })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Dojo</span>
                </button>
              </div>
            }
          >
            {rows.length === 0 ? (
              <EmptyState
                title="No dojos matched your filter"
                description="Clear the search input, switch the status filter, or create a new branch."
                actionLabel="Reset filters"
                onAction={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                  onSelectDojo('all');
                }}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Dojo</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Lead Instructor</th>
                      <th className="px-4 py-3.5 text-right">Karatekas</th>
                      <th className="px-4 py-3.5 text-right">
                        {dataMode === 'api' ? 'Fee Plans' : 'Monthly Fees'}
                      </th>
                      <th className="px-6 py-3.5 text-right sm:px-7">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {rows.map((dojo) => {
                      const isInactive =
                        dojo.apiStatus === 'inactive' ||
                        dojo.status === 'Inactive';
                      const feeRate =
                        dojo.monthlyFeeExpected > 0
                          ? Math.round(
                              (dojo.monthlyFeeCollected /
                                dojo.monthlyFeeExpected) *
                                100,
                            )
                          : null;
                      const primaryMonthlyFee =
                        dojo.monthlyFee !== undefined
                          ? dojo.monthlyFee
                          : dojo.monthlyFeeCollected;
                      return (
                        <tr
                          key={dojo.id}
                          className="transition-colors hover:bg-[#FAF8F4]"
                        >
                          <td className="px-6 py-4 sm:px-7">
                            <div className="flex items-center gap-3.5">
                              {dataMode === 'api' && (
                                <AuthenticatedApiImage
                                  service={service}
                                  mediaUrl={dojo.logoUrl}
                                  alt={`${dojo.name} logo`}
                                  fallbackText={dojo.name}
                                  className="h-10 w-10 rounded-md"
                                  refreshKey={mediaVersion}
                                />
                              )}
                              <div>
                                <p className="font-semibold text-[#171614]">
                                  {dojo.name}
                                </p>
                                <p className="mt-0.5 text-[12.5px] text-[#787268]">
                                  <span className="font-mono-tabular">{dojo.code}</span> · {dojo.cityArea}
                                  {dojo.matAreas > 0
                                    ? ` · ${dojo.matAreas} mats`
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-[13px] font-semibold">
                            <span
                              className={
                                isInactive
                                  ? 'text-[#787268]'
                                  : 'text-[#1F6B48]'
                              }
                            >
                              {isInactive ? 'Archived' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-[#534F49]">
                            {dojo.leadInstructor}
                          </td>
                          <td className="px-4 py-4 text-right font-mono-tabular font-semibold text-[#171614]">
                            {dataMode === 'api' && dojo.totalKaratekas === 0
                              ? '—'
                              : formatIndianNumber(dojo.totalKaratekas)}
                          </td>
                          <td className="px-4 py-4 text-right tabular-nums">
                            <span className="font-mono-tabular font-semibold text-[#171614]">
                              {primaryMonthlyFee > 0
                                ? formatCurrencyAmount(
                                    primaryMonthlyFee,
                                    organisation.currencySymbol,
                                  )
                                : '—'}
                            </span>
                            {dataMode === 'api' && primaryMonthlyFee > 0 && (
                              <span className="ml-1 text-[12px] text-[#787268]">
                                /mo
                              </span>
                            )}
                            {feeRate !== null && (
                              <span className="ml-2 text-[12px] font-semibold text-[#1F6B48]">
                                {feeRate}%
                              </span>
                            )}
                            {dataMode === 'api' &&
                              (dojo.quarterlyFee !== undefined ||
                                dojo.annuallyFee !== undefined) && (
                                <p className="mt-0.5 font-mono-tabular text-[11.5px] text-[#787268]">
                                  {dojo.quarterlyFee !== undefined
                                    ? `Q: ${formatCurrencyAmount(
                                        dojo.quarterlyFee,
                                        organisation.currencySymbol,
                                      )}`
                                    : ''}
                                  {dojo.quarterlyFee !== undefined &&
                                  dojo.annuallyFee !== undefined
                                    ? ' · '
                                    : ''}
                                  {dojo.annuallyFee !== undefined
                                    ? `Y: ${formatCurrencyAmount(
                                        dojo.annuallyFee,
                                        organisation.currencySymbol,
                                      )}`
                                    : ''}
                                </p>
                              )}
                          </td>
                          <td className="px-6 py-4 text-right sm:px-7">
                            <div className="inline-flex items-center justify-end gap-3.5 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!canManageLiveRecords}
                                title={
                                  canManageLiveRecords
                                    ? `Edit ${dojo.name}`
                                    : 'Read-only in Demo Mode'
                                }
                                onClick={() =>
                                  setDojoDrawer({
                                    open: true,
                                    mode: 'edit',
                                    dojo,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={!canManageLiveRecords}
                                title={
                                  canManageLiveRecords
                                    ? isInactive
                                      ? `Reactivate ${dojo.name}`
                                      : `Archive ${dojo.name}`
                                    : 'Read-only in Demo Mode'
                                }
                                onClick={() => {
                                  setArchiveError(null);
                                  setArchiveTarget(dojo);
                                }}
                                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#534F49] hover:text-[#911E19] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                              >
                                {isInactive ? (
                                  <>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-3.5 w-3.5" />
                                    <span>Archive</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectDojo(
                                    selectedDojoId === dojo.id ? 'all' : dojo.id,
                                  )
                                }
                                className="text-[13px] font-semibold text-[#B92922] hover:text-[#911E19] cursor-pointer"
                              >
                                {selectedDojoId === dojo.id
                                  ? 'Clear scope'
                                  : 'Scope'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        );
      }

      case 'students': {
        const students = payload?.students ?? [];
        const beltSet = new Set(
          students
            .map((s) => s.rankLabel.trim())
            .filter((belt) => belt.length > 0),
        );
        if (beltFilter !== 'All') {
          beltSet.add(beltFilter);
        }
        const availableBelts = Array.from(beltSet).sort((a, b) =>
          a.localeCompare(b),
        );

        const rows = students.filter((s) => {
          const matchesStatus =
            statusFilter === 'All' ||
            (dataMode === 'api'
              ? (s.status ?? 'active').toLowerCase() ===
                statusFilter.toLowerCase()
              : s.feeStatus === statusFilter);
          const matchesBelt =
            beltFilter === 'All' || s.rankLabel.trim() === beltFilter;
          const matchesQuery =
            !normalizedQuery ||
            s.name.toLowerCase().includes(normalizedQuery) ||
            s.memberId.toLowerCase().includes(normalizedQuery) ||
            (s.rollNumber ?? '').toLowerCase().includes(normalizedQuery) ||
            s.rankLabel.toLowerCase().includes(normalizedQuery) ||
            (s.parentGuardianMobile ?? '')
              .toLowerCase()
              .includes(normalizedQuery) ||
            (s.studentMobile ?? '').toLowerCase().includes(normalizedQuery) ||
            (s.email ?? '').toLowerCase().includes(normalizedQuery) ||
            (s.batchClass ?? '').toLowerCase().includes(normalizedQuery);
          return matchesStatus && matchesBelt && matchesQuery;
        });

        const studentFilterOptions =
          dataMode === 'api'
            ? [
                { value: 'All', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]
            : [
                { value: 'All', label: 'All' },
                { value: 'Paid', label: 'Paid' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Overdue', label: 'Overdue' },
              ];

        const hasActiveClientFilter =
          Boolean(normalizedQuery) || beltFilter !== 'All';

        return (
          <SectionCard
            title={
              dataMode === 'api' ? 'Karateka Registry' : 'Karateka Registry Preview'
            }
            subtitle={
              dataMode === 'demo'
                ? 'DEMO DATA · Isolated preview records (read-only)'
                : hasActiveClientFilter
                  ? `${rows.length} of ${students.length} loaded student records matched`
                  : `${students.length} student records in current page`
            }
            noPadding
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                <SegmentedControl
                  ariaLabel="Filter students"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={studentFilterOptions}
                />
                <select
                  aria-label="Filter students by belt rank"
                  value={beltFilter}
                  onChange={(e) => setBeltFilter(e.target.value)}
                  className="h-10 max-w-[168px] rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3 text-[13px] font-medium text-[#171614] focus:border-[#171614] focus:outline-none"
                >
                  <option value="All">All Belts</option>
                  {availableBelts.map((belt) => (
                    <option key={belt} value={belt}>
                      {belt}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787268]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, roll no, mobile..."
                    className="h-10 w-56 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] pl-9 pr-3 text-[13.5px] text-[#171614] placeholder:text-[#8E877D] focus:border-[#171614] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={!canManageStudents}
                  title={
                    canManageStudents
                      ? 'Register a new student'
                      : 'Sign in with Live API mode to register students'
                  }
                  onClick={() =>
                    setStudentDrawer({
                      open: true,
                      mode: 'create',
                      student: null,
                    })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Register Student</span>
                </button>
              </div>
            }
          >
            <div className="flex items-start gap-2.5 border-b border-[#EDE8DE] bg-[#FAF8F4] px-6 py-3 text-[12.5px] text-[#534F49] sm:px-7">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#787268]" />
              <span>
                <span className="font-semibold text-[#171614]">
                  Bulk Student Import:
                </span>{' '}
                Currently unavailable on Web — pending backend bulk-import
                endpoint support. Register or edit individual karatekas above.
              </span>
            </div>
            {rows.length === 0 ? (
              <EmptyState
                title={
                  students.length === 0
                    ? 'No students found in this scope'
                    : 'No karatekas matched your filter'
                }
                description={
                  students.length === 0
                    ? 'Register a new karateka or switch the dojo and status filters.'
                    : 'Adjust your search query, belt rank, or status filter.'
                }
                actionLabel={
                  hasActiveClientFilter ||
                  statusFilter !== 'All' ||
                  selectedDojoId !== 'all'
                    ? 'Reset filters'
                    : canManageStudents
                      ? 'Register Student'
                      : undefined
                }
                onAction={
                  hasActiveClientFilter ||
                  statusFilter !== 'All' ||
                  selectedDojoId !== 'all'
                    ? () => {
                        setSearchQuery('');
                        setStatusFilter('All');
                        setBeltFilter('All');
                        if (selectedDojoId !== 'all') onSelectDojo('all');
                      }
                    : canManageStudents
                      ? () =>
                          setStudentDrawer({
                            open: true,
                            mode: 'create',
                            student: null,
                          })
                      : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Karateka</th>
                      <th className="px-4 py-3.5">Dojo</th>
                      <th className="px-4 py-3.5">Current Rank</th>
                      <th className="px-4 py-3.5">
                        {dataMode === 'api'
                          ? 'Fee Plan & Status'
                          : 'Tuition Standing'}
                      </th>
                      <th className="px-4 py-3.5 text-right">
                        {dataMode === 'api'
                          ? 'Admission / Updated'
                          : '30-Day Attendance'}
                      </th>
                      <th className="px-6 py-3.5 text-right sm:px-7">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {rows.map((student) => {
                      const isInactive =
                        student.apiStatus === 'inactive' ||
                        (student.status ?? 'active').toLowerCase() ===
                          'inactive';
                      return (
                        <tr
                          key={student.id}
                          className="transition-colors hover:bg-[#FAF8F4]"
                        >
                          <td className="px-6 py-4 sm:px-7">
                            <div className="flex items-center gap-3.5">
                              {dataMode === 'api' && (
                                <AuthenticatedApiImage
                                  service={service}
                                  mediaUrl={student.photoUrl}
                                  alt={student.name}
                                  fallbackText={student.name}
                                  className="h-10 w-10 rounded-full"
                                  refreshKey={mediaVersion}
                                />
                              )}
                              <div>
                                <p className="font-semibold text-[#171614]">
                                  {student.name}
                                </p>
                                <p className="mt-0.5 font-mono-tabular text-[12px] text-[#787268]">
                                  {student.rollNumber || student.memberId}
                                  {student.batchClass ? (
                                    <span className="font-sans">
                                      {' '}
                                      · {student.batchClass}
                                    </span>
                                  ) : (
                                    ''
                                  )}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-[#534F49]">
                            {student.dojoName}
                          </td>
                          <td className="px-4 py-4">
                            <BeltIndicator
                              beltColor={student.beltColor}
                              rankLabel={student.rankLabel}
                            />
                          </td>
                          <td className="px-4 py-4 text-[13.5px]">
                            {dataMode === 'api' ? (
                              <div>
                                <p className="font-medium text-[#171614]">
                                  {student.feePlan?.trim() || 'No fee plan'}
                                </p>
                                <p
                                  className={`text-[12px] font-semibold ${
                                    isInactive
                                      ? 'text-[#787268]'
                                      : 'text-[#1F6B48]'
                                  }`}
                                >
                                  {isInactive ? 'Inactive (Archived)' : 'Active'}
                                </p>
                              </div>
                            ) : (
                              <span
                                className={`font-semibold ${
                                  student.feeStatus === 'Paid'
                                    ? 'text-[#1F6B48]'
                                    : student.feeStatus === 'Overdue'
                                      ? 'text-[#B92922]'
                                      : 'text-[#A55A10]'
                                }`}
                              >
                                {student.feeStatus}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right font-mono-tabular text-[13px] text-[#534F49]">
                            {dataMode === 'api'
                              ? student.lastSession
                              : student.attendanceRate30d !== null
                                ? `${student.attendanceRate30d}%`
                                : '—'}
                          </td>
                          <td className="px-6 py-4 text-right sm:px-7">
                            <div className="inline-flex items-center justify-end gap-3.5 whitespace-nowrap">
                              <button
                                type="button"
                                disabled={!canManageStudents}
                                title={
                                  canManageStudents
                                    ? `Edit ${student.name}`
                                    : 'Read-only in Demo Mode'
                                }
                                onClick={() =>
                                  setStudentDrawer({
                                    open: true,
                                    mode: 'edit',
                                    student,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                disabled={!canManageStudents}
                                title={
                                  canManageStudents
                                    ? isInactive
                                      ? `Reactivate ${student.name}`
                                      : `Archive ${student.name}`
                                    : 'Read-only in Demo Mode'
                                }
                                onClick={() => {
                                  setStudentArchiveError(null);
                                  setStudentArchiveTarget(student);
                                }}
                                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#534F49] hover:text-[#911E19] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                              >
                                {isInactive ? (
                                  <>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-3.5 w-3.5" />
                                    <span>Archive</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {renderPaginationFooter(
              payload?.nextCursor ?? null,
              dataMode === 'api'
                ? 'Search and belt filters apply to currently loaded page (max 50 per page)'
                : undefined,
            )}
          </SectionCard>
        );
      }

      case 'instructors': {
        const instructors = payload?.instructors ?? [];
        return (
          <SectionCard
            title="Sensei & Senior Instructor Roster"
            subtitle={`${instructors.length} credentialed instructors in current scope`}
            noPadding
            action={
              dataMode === 'api' ? (
                <SegmentedControl
                  ariaLabel="Filter instructors by status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'All', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'invited', label: 'Invited' },
                    { value: 'disabled', label: 'Disabled' },
                    { value: 'revoked', label: 'Revoked' },
                  ]}
                />
              ) : undefined
            }
          >
            <div className="flex items-start gap-2.5 border-b border-[#EDE8DE] bg-[#FAF8F4] px-6 py-3 text-[12.5px] text-[#534F49] sm:px-7">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#787268]" />
              <span>
                <span className="font-semibold text-[#171614]">
                  Read-only on Web:
                </span>{' '}
                Instructor Account Management (adding, editing, or provisioning
                Sensei/Shihan logins) is currently unavailable — pending backend
                Firebase Authentication provisioning and role-linking support.
              </span>
            </div>
            {instructors.length === 0 ? (
              <EmptyState
                title="No instructor accounts found"
                description="Instructor accounts assigned to this scope will appear here."
                actionLabel={
                  statusFilter !== 'All'
                    ? 'Reset status filter'
                    : selectedDojoId !== 'all'
                      ? 'Show all dojos'
                      : undefined
                }
                onAction={
                  statusFilter !== 'All'
                    ? () => setStatusFilter('All')
                    : selectedDojoId !== 'all'
                      ? () => onSelectDojo('all')
                      : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Instructor</th>
                      <th className="px-4 py-3.5">
                        {dataMode === 'api' ? 'Role' : 'Dan Grade'}
                      </th>
                      <th className="px-4 py-3.5">
                        {dataMode === 'api' ? 'Assigned Dojos' : 'Primary Dojo'}
                      </th>
                      <th className="px-4 py-3.5 text-right">Weekly Classes</th>
                      <th className="px-4 py-3.5 text-right">Active Students</th>
                      <th className="px-6 py-3.5 text-right sm:px-7">
                        {dataMode === 'api' ? 'Account Status' : 'Certification'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {instructors.map((inst) => (
                      <tr
                        key={inst.id}
                        className="transition-colors hover:bg-[#FAF8F4]"
                      >
                        <td className="px-6 py-4 sm:px-7">
                          <p className="font-semibold text-[#171614]">
                            {inst.name}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#787268]">
                            {inst.designation}
                          </p>
                        </td>
                        <td className="px-4 py-4 font-medium text-[#171614]">
                          {inst.rank}
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {inst.primaryDojoName}
                        </td>
                        <td className="px-4 py-4 text-right font-mono-tabular font-semibold text-[#171614]">
                          {inst.weeklyClasses !== null ? inst.weeklyClasses : '—'}
                        </td>
                        <td className="px-4 py-4 text-right font-mono-tabular text-[#171614]">
                          {inst.activeStudents !== null ? inst.activeStudents : '—'}
                        </td>
                        <td className="px-6 py-4 text-right text-[13px] font-semibold sm:px-7">
                          <span
                            className={
                              inst.certificationStatus === 'Current' ||
                              inst.certificationStatus === 'active'
                                ? 'text-[#1F6B48]'
                                : inst.certificationStatus === 'disabled' ||
                                    inst.certificationStatus === 'revoked'
                                  ? 'text-[#B92922]'
                                  : 'text-[#A55A10]'
                            }
                          >
                            {inst.certificationStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'schedules': {
        const schedules = payload?.schedules ?? [];
        return (
          <SectionCard
            title="Class Timetable"
            subtitle={`${schedules.length} upcoming sessions across ${selectedDojoName}`}
            noPadding
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!canPublishNotices}
                  title={
                    canPublishNotices
                      ? 'Publish a class notice to parents & students'
                      : 'Sign in with Live API mode to publish notices'
                  }
                  onClick={() => setNoticeDrawerOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#171614] hover:border-[#171614] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>Class Notice</span>
                </button>
                <button
                  type="button"
                  disabled={!canManageSchedules}
                  title={
                    canManageSchedules
                      ? 'Open Weekly Schedule Builder'
                      : 'Sign in with Live API mode to build weekly schedules'
                  }
                  onClick={() => setWeeklyDrawerOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#171614] hover:border-[#171614] hover:bg-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Weekly Builder</span>
                </button>
                <button
                  type="button"
                  disabled={!canManageSchedules}
                  title={
                    canManageSchedules
                      ? 'Create a new class schedule'
                      : 'Sign in with Live API mode to create schedules'
                  }
                  onClick={() =>
                    setScheduleDrawer({
                      open: true,
                      mode: 'create',
                      schedule: null,
                    })
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Schedule</span>
                </button>
              </div>
            }
          >
            {schedules.length === 0 ? (
              <EmptyState
                title="No class schedules found"
                description="Class schedules created for this scope will appear here."
                actionLabel={
                  selectedDojoId !== 'all'
                    ? 'Show all dojos'
                    : canManageSchedules
                      ? 'Create Schedule'
                      : undefined
                }
                onAction={
                  selectedDojoId !== 'all'
                    ? () => onSelectDojo('all')
                    : canManageSchedules
                      ? () =>
                          setScheduleDrawer({
                            open: true,
                            mode: 'create',
                            schedule: null,
                          })
                      : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Day &amp; Time</th>
                      <th className="px-4 py-3.5">Class</th>
                      <th className="px-4 py-3.5">Dojo</th>
                      <th className="px-4 py-3.5">Lead Sensei</th>
                      <th className="px-4 py-3.5">Schedule Days</th>
                      <th className="px-6 py-3.5 text-right sm:px-7">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {schedules.map((cls) => (
                      <tr
                        key={cls.id}
                        className="transition-colors hover:bg-[#FAF8F4]"
                      >
                        <td className="px-6 py-4 sm:px-7">
                          <p className="font-mono-tabular font-semibold text-[#171614]">
                            {cls.startTime} – {cls.endTime}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#787268]">
                            {cls.dayBucket}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-[#171614]">
                            {cls.title}
                          </p>
                          <p className="mt-0.5 text-[12.5px] text-[#787268]">
                            {cls.discipline}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {cls.dojoName}
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {cls.instructorName}
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {cls.beltRange}
                        </td>
                        <td className="px-6 py-4 text-right sm:px-7">
                          <div className="inline-flex items-center justify-end gap-3.5 whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!canMarkAttendance}
                              title={
                                canMarkAttendance
                                  ? `Mark attendance for ${cls.title}`
                                  : 'Read-only in Demo Mode'
                              }
                              onClick={() =>
                                setAttendanceDrawer({
                                  open: true,
                                  schedule: cls,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#B92922] hover:text-[#911E19] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              <CheckSquare className="h-3.5 w-3.5" />
                              <span>Attendance</span>
                            </button>
                            <button
                              type="button"
                              disabled={!canManageSchedules}
                              title={
                                canManageSchedules
                                  ? `Edit ${cls.title}`
                                  : 'Read-only in Demo Mode'
                              }
                              onClick={() =>
                                setScheduleDrawer({
                                  open: true,
                                  mode: 'edit',
                                  schedule: cls,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'attendance': {
        const attendance = payload?.attendance ?? [];
        const availableSchedules = payload?.schedules ?? [];
        return (
          <SectionCard
            title="Daily Attendance Log"
            subtitle={`Federation roll-call summary (${selectedDojoName})`}
            noPadding
            action={
              <button
                type="button"
                disabled={!canMarkAttendance || availableSchedules.length === 0}
                title={
                  !canMarkAttendance
                    ? 'Sign in with Live API mode to mark attendance'
                    : availableSchedules.length === 0
                      ? 'Create a class schedule first to mark session attendance'
                      : 'Mark attendance for a scheduled class session'
                }
                onClick={() =>
                  setAttendanceDrawer({ open: true, schedule: null })
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckSquare className="h-4 w-4" />
                <span>Mark Session Attendance</span>
              </button>
            }
          >
            {attendance.length === 0 ? (
              <EmptyState
                title="No attendance sessions recorded"
                description="Attendance sessions logged for this dojo scope will appear here."
                actionLabel={selectedDojoId !== 'all' ? 'Show all dojos' : undefined}
                onAction={
                  selectedDojoId !== 'all' ? () => onSelectDojo('all') : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Date</th>
                      <th className="px-4 py-3.5">Day</th>
                      <th className="px-4 py-3.5 text-right">Checked In</th>
                      <th className="px-4 py-3.5 text-right">Scheduled</th>
                      <th className="px-6 py-3.5 text-right sm:px-7">
                        Attendance Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {[...attendance].reverse().map((row) => {
                      const rateNumeric =
                        row.scheduled > 0
                          ? (row.attended / row.scheduled) * 100
                          : 0;
                      const rate = rateNumeric.toFixed(1);
                      return (
                        <tr
                          key={row.dateIso}
                          className="transition-colors hover:bg-[#FAF8F4]"
                        >
                          <td className="px-6 py-3.5 font-semibold text-[#171614] sm:px-7">
                            {row.label}
                            {row.isToday && (
                              <span className="ml-2.5 text-[12px] font-semibold text-[#B92922]">
                                Today
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-[#534F49]">
                            {row.shortDay || '—'}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono-tabular font-semibold text-[#171614]">
                            {row.attended}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono-tabular text-[#534F49]">
                            {row.scheduled}
                          </td>
                          <td className="px-6 py-3.5 text-right sm:px-7">
                            <div className="inline-flex items-center justify-end gap-3">
                              <div
                                className="hidden h-[4px] w-20 overflow-hidden rounded-full bg-[#EDE8DE] sm:block"
                                aria-hidden="true"
                              >
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, rateNumeric)}%`,
                                    backgroundColor: row.isToday
                                      ? '#B92922'
                                      : '#1E3251',
                                  }}
                                />
                              </div>
                              <span className="font-mono-tabular font-semibold text-[#171614]">
                                {rate}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'fees': {
        const feeLedger = payload?.feeLedger ?? [];
        const snapshot = payload?.dashboardSnapshot;
        const pageTotal = feeLedger.reduce((sum, item) => sum + item.amount, 0);
        return (
          <SectionCard
            title={
              dataMode === 'api'
                ? 'Tuition & Payment Ledger'
                : 'Tuition & Payment Ledger Preview'
            }
            subtitle={
              dataMode === 'api'
                ? `${formatCurrencyAmount(
                    pageTotal,
                    organisation.currencySymbol,
                  )} on current page (${feeLedger.length} rows${
                    snapshot?.metrics.apiCounts
                      ? ` · ${formatIndianNumber(
                          snapshot.metrics.apiCounts.payments,
                        )} total recorded`
                      : ''
                  })`
                : snapshot
                  ? `${formatCurrencyAmount(
                      snapshot.metrics.feeCollected,
                      organisation.currencySymbol,
                    )} collected${
                      snapshot.metrics.feeExpected > 0
                        ? ` of ${formatCurrencyAmount(
                            snapshot.metrics.feeExpected,
                            organisation.currencySymbol,
                          )} (${snapshot.metrics.feeCollectionRate.toFixed(1)}%)`
                        : ''
                    }`
                  : 'Recorded payments'
            }
            noPadding
            action={
              <button
                type="button"
                disabled={!canRecordPayments}
                title={
                  canRecordPayments
                    ? 'Record a new fee payment'
                    : 'Sign in with Live API mode to record fee payments'
                }
                onClick={() => setPaymentDrawerOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Record Fee Payment</span>
              </button>
            }
          >
            {feeLedger.length === 0 ? (
              <EmptyState
                title="No payments recorded"
                description="Tuition and fee receipts for this dojo scope will appear here."
                actionLabel={selectedDojoId !== 'all' ? 'Show all dojos' : undefined}
                onAction={
                  selectedDojoId !== 'all' ? () => onSelectDojo('all') : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4]/70 text-[12px] font-semibold tracking-[0.02em] text-[#787268]">
                      <th className="px-6 py-3.5 sm:px-7">Invoice</th>
                      <th className="px-4 py-3.5">Karateka</th>
                      <th className="px-4 py-3.5">Dojo</th>
                      <th className="px-4 py-3.5">Plan</th>
                      <th className="px-4 py-3.5 text-right">Amount</th>
                      <th className="px-6 py-3.5 text-right sm:px-7">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDE8DE] text-[14px]">
                    {feeLedger.map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-[#FAF8F4]"
                      >
                        <td className="px-6 py-4 sm:px-7">
                          <p className="font-mono-tabular font-semibold text-[#171614]">
                            {item.invoiceNo}
                          </p>
                          <p className="mt-0.5 font-mono-tabular text-[12px] text-[#787268]">
                            {item.dueDate}
                          </p>
                        </td>
                        <td className="px-4 py-4 font-medium text-[#171614]">
                          {item.studentName}
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {item.dojoName}
                        </td>
                        <td className="px-4 py-4 text-[#534F49]">
                          {item.planName}
                        </td>
                        <td className="px-4 py-4 text-right font-mono-tabular font-semibold text-[#171614]">
                          {formatCurrencyAmount(
                            item.amount,
                            item.currencySymbol ?? organisation.currencySymbol,
                          )}
                        </td>
                        <td className="px-6 py-4 text-right text-[13px] font-semibold sm:px-7">
                          <span
                            className={
                              item.status === 'Settled'
                                ? 'text-[#1F6B48]'
                                : item.status === 'Overdue'
                                  ? 'text-[#B92922]'
                                  : 'text-[#A55A10]'
                            }
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'grading':
      case 'events': {
        const filtered =
          moduleId === 'grading'
            ? (payload?.grading ?? [])
            : (payload?.tournaments ?? []);

        return (
          <SectionCard
            title={
              moduleId === 'grading'
                ? dataMode === 'api'
                  ? 'Kyu & Dan Belt Promotions'
                  : 'Scheduled Kyu & Dan Grading Panels'
                : 'Federation Tournaments & Championships'
            }
            subtitle={`${filtered.length} ${
              moduleId === 'grading' ? 'grading' : 'tournament'
            } entries`}
            noPadding
            action={
              moduleId === 'events' ? (
                <div className="flex flex-wrap items-center gap-2">
                  {dataMode === 'api' && (
                    <SegmentedControl
                      ariaLabel="Filter tournaments by status"
                      value={statusFilter}
                      onChange={setStatusFilter}
                      options={[
                        { value: 'All', label: 'All' },
                        { value: 'upcoming', label: 'Upcoming' },
                        { value: 'completed', label: 'Completed' },
                      ]}
                    />
                  )}
                  <button
                    type="button"
                    disabled={!canManageTournaments}
                    title={
                      canManageTournaments
                        ? 'Announce a new championship or tournament'
                        : 'Sign in with Live API mode to announce tournaments'
                    }
                    onClick={() =>
                      setTournamentDrawer({
                        open: true,
                        mode: 'create',
                        tournament: null,
                      })
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Announce Tournament</span>
                  </button>
                </div>
              ) : undefined
            }
          >
            {moduleId === 'grading' && (
              <div className="flex items-start gap-2.5 border-b border-[#EDE8DE] bg-[#FAF8F4] px-6 py-3.5 text-[12.5px] leading-relaxed text-[#534F49] sm:px-7">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#787268]" />
                <span>
                  <span className="font-semibold text-[#171614]">
                    Read-only on Web:
                  </span>{' '}
                  Belt Promotions (awarding or editing Kyu/Dan promotions) is
                  currently unavailable — pending backend atomic promotion and
                  student rank synchronisation support.
                </span>
              </div>
            )}
            {filtered.length === 0 ? (
              <EmptyState
                title={
                  moduleId === 'events' && statusFilter !== 'All'
                    ? 'No tournaments matched this status'
                    : 'No scheduled entries for this dojo'
                }
                description="Expand the dojo selector or reset filters to view federation-wide records."
                actionLabel={
                  moduleId === 'events' && statusFilter !== 'All'
                    ? 'Reset status filter'
                    : 'Show all dojos'
                }
                onAction={() => {
                  if (moduleId === 'events' && statusFilter !== 'All') {
                    setStatusFilter('All');
                  } else {
                    onSelectDojo('all');
                  }
                }}
              />
            ) : (
              <div className="divide-y divide-[#EDE8DE]">
                {filtered.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col justify-between gap-4 px-6 py-5 transition-colors hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:px-7"
                  >
                    <div className="flex items-start gap-4">
                      {dataMode === 'api' && moduleId === 'events' && (
                        <AuthenticatedApiImage
                          service={service}
                          mediaUrl={evt.posterUrl}
                          alt={evt.title}
                          fallbackText={evt.monthShort}
                          className="h-12 w-12 rounded-md"
                          refreshKey={mediaVersion}
                        />
                      )}
                      <div>
                        <p className="font-mono-tabular text-[12px] font-semibold text-[#B92922]">
                          {evt.dateLabel}
                        </p>
                        <h3 className="font-display mt-1 text-[17px] font-bold tracking-[-0.015em] text-[#171614]">
                          {evt.title}
                        </h3>
                        <p className="mt-1 text-[13.5px] text-[#534F49]">
                          {evt.venue} · {evt.chiefExaminerOrHost}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-5 text-left sm:text-right">
                      <div>
                        <p className="font-mono-tabular text-[13.5px] font-semibold text-[#171614]">
                          {evt.participantsLabel}
                        </p>
                        <p className="mt-0.5 text-[12px] font-medium text-[#787268]">
                          {evt.statusLabel}
                        </p>
                      </div>
                      {moduleId === 'events' && (
                        <button
                          type="button"
                          disabled={!canManageTournaments}
                          title={
                            canManageTournaments
                              ? `Edit ${evt.title}`
                              : 'Read-only in Demo Mode'
                          }
                          onClick={() =>
                            setTournamentDrawer({
                              open: true,
                              mode: 'edit',
                              tournament: evt,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171614] hover:text-[#B92922] disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'announcements': {
        const announcements = payload?.announcements ?? [];
        return (
          <SectionCard
            title="Published Federation Announcements"
            subtitle="Broadcasts synced with DojoFLOW mobile applications"
            noPadding
            action={
              <button
                type="button"
                disabled={!canPublishNotices}
                title={
                  canPublishNotices
                    ? 'Publish a class notice'
                    : 'Sign in with Live API mode to publish class notices'
                }
                onClick={() => setNoticeDrawerOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#B92922] px-4 text-[13px] font-semibold text-white hover:bg-[#911E19] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="h-4 w-4" />
                <span>Publish Class Notice</span>
              </button>
            }
          >
            {announcements.length === 0 ? (
              <EmptyState
                title="No announcements published"
                description="Announcements published for this dojo scope will appear here."
                actionLabel={selectedDojoId !== 'all' ? 'Show all dojos' : undefined}
                onAction={
                  selectedDojoId !== 'all' ? () => onSelectDojo('all') : undefined
                }
              />
            ) : (
              <div className="divide-y divide-[#EDE8DE]">
                {announcements.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 px-6 py-5 transition-colors hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:px-7"
                  >
                    <div>
                      <p className="text-[14.5px] font-semibold text-[#171614]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[13px] text-[#534F49]">
                        {item.dojoName} · Audience: {item.audience} · By{' '}
                        {item.publishedBy}
                      </p>
                    </div>
                    <div className="shrink-0 text-left sm:text-right font-mono-tabular">
                      <p className="text-[13px] font-semibold text-[#171614]">
                        {item.readRate}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#787268]">
                        {item.publishedDate}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {renderPaginationFooter(payload?.nextCursor ?? null)}
          </SectionCard>
        );
      }

      case 'reports': {
        const snapshot = payload?.dashboardSnapshot;
        const reportData = payload?.report;
        const columns = REPORT_COLUMNS[selectedReportType];
        const summaryRows: {
          type: ReportType;
          name: string;
          cadence: string;
          metric: string;
        }[] = [
          {
            type: 'students',
            name: 'Students Report (students)',
            cadence: 'Cursor-paginated students rows',
            metric: snapshot
              ? `${formatIndianNumber(snapshot.metrics.totalKaratekas)} total karatekas`
              : '—',
          },
          {
            type: 'attendance',
            name: 'Attendance Report (attendance)',
            cadence: 'Cursor-paginated attendance_sessions rows',
            metric: snapshot?.metrics.apiCounts
              ? `${formatIndianNumber(snapshot.metrics.apiCounts.attendance)} sessions`
              : snapshot
                ? `${snapshot.metrics.todayAttendanceRate.toFixed(1)}% latest session rate`
                : '—',
          },
          {
            type: 'fees',
            name: 'Fees & Payments Report (fees)',
            cadence: 'Cursor-paginated payments rows',
            metric: snapshot?.metrics.apiCounts
              ? `${formatIndianNumber(snapshot.metrics.apiCounts.payments)} payment records`
              : snapshot
                ? `${formatCurrencyAmount(
                    snapshot.metrics.feeCollected,
                    organisation.currencySymbol,
                  )} recorded`
                : '—',
          },
          {
            type: 'grading',
            name: 'Grading Promotions Report (grading)',
            cadence: 'Cursor-paginated belt_promotions rows',
            metric: snapshot?.metrics.apiCounts
              ? `${formatIndianNumber(snapshot.metrics.apiCounts.grading)} promotion records`
              : 'Kyu & Dan promotion records',
          },
          {
            type: 'events',
            name: 'Tournaments & Events Report (events)',
            cadence: 'Cursor-paginated tournaments rows',
            metric: snapshot?.metrics.apiCounts
              ? `${formatIndianNumber(snapshot.metrics.apiCounts.tournaments)} tournament records`
              : 'Federation & dojo events',
          },
        ];

        return (
          <div className="space-y-7">
            <SectionCard
              title="Executive Reports Directory"
              subtitle="Aligned with the five implemented API report endpoints: students, attendance, fees, grading, events"
              noPadding
            >
              <div className="divide-y divide-[#EDE8DE]">
                {summaryRows.map((report) => {
                  const isActive =
                    dataMode === 'api' && selectedReportType === report.type;
                  return (
                    <div
                      key={report.type}
                      className={`flex flex-col justify-between gap-3 px-6 py-4.5 transition-colors sm:flex-row sm:items-center sm:px-7 ${
                        isActive ? 'bg-[#FBF1EF]/70' : 'hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <div>
                        <p className="text-[14.5px] font-semibold text-[#171614]">
                          {report.name}
                        </p>
                        <p className="mt-0.5 text-[13px] text-[#787268]">
                          {report.cadence}
                        </p>
                      </div>
                      <div className="flex items-center gap-5">
                        <p className="font-mono-tabular text-[13.5px] font-semibold text-[#171614]">
                          {report.metric}
                        </p>
                        {dataMode === 'api' && (
                          <button
                            type="button"
                            onClick={() => setSelectedReportType(report.type)}
                            className={`text-[13px] font-semibold transition-colors cursor-pointer ${
                              isActive
                                ? 'text-[#911E19]'
                                : 'text-[#B92922] hover:text-[#911E19]'
                            }`}
                          >
                            {isActive ? 'Viewing' : 'Inspect'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            {dataMode === 'api' && (
              <SectionCard
                title={`Live Report Rows — ${selectedReportType}`}
                subtitle={
                  reportData
                    ? `${reportData.items.length} records in current page · Generated ${reportData.generatedAt}`
                    : 'Loading report rows from Management API'
                }
                noPadding
                action={
                  <SegmentedControl
                    ariaLabel="Select API report type"
                    value={selectedReportType}
                    onChange={setSelectedReportType}
                    options={REPORT_TYPE_OPTIONS}
                  />
                }
              >
                {!reportData || reportData.items.length === 0 ? (
                  <EmptyState
                    title={`No ${selectedReportType} report rows`}
                    description="No records were returned for this report type and dojo scope."
                    actionLabel={
                      selectedDojoId !== 'all' ? 'Show all dojos' : undefined
                    }
                    onAction={
                      selectedDojoId !== 'all'
                        ? () => onSelectDojo('all')
                        : undefined
                    }
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#EDE8DE] bg-[#FAF8F4] text-[12px] font-semibold text-[#787268]">
                          {columns.map((col) => (
                            <th
                              key={col.key}
                              className="px-5 py-3.5 first:px-6 last:px-6 sm:first:px-7 sm:last:px-7"
                            >
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE8DE] text-[13.5px]">
                        {reportData.items.map((row) => (
                          <tr
                            key={row.id}
                            className="transition-colors hover:bg-[#FAF8F4]"
                          >
                            {columns.map((col) => (
                              <td
                                key={col.key}
                                className="px-5 py-3.5 first:px-6 first:font-semibold first:text-[#171614] last:px-6 sm:first:px-7 sm:last:px-7 text-[#534F49] font-mono-tabular"
                              >
                                {formatReportCellValue(
                                  col.key,
                                  row[col.key],
                                  organisation.currencySymbol,
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {renderPaginationFooter(payload?.nextCursor ?? null)}
              </SectionCard>
            )}
          </div>
        );
      }

      case 'settings':
        return (
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-2">
            <SectionCard
              title="Organisation Profile"
              subtitle="Federation identity synchronised with DojoFLOW mobile"
              action={
                <button
                  type="button"
                  disabled={!canManageLiveRecords}
                  title={
                    canManageLiveRecords
                      ? 'Edit organisation profile and emblem'
                      : 'Sign in with Live API mode to edit organisation profile'
                  }
                  onClick={() => setOrgDrawerOpen(true)}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#171614] hover:border-[#171614] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Profile</span>
                </button>
              }
            >
              {dataMode === 'api' && (
                <div className="mb-5 flex items-center gap-4 border-b border-[#EDE8DE] pb-5">
                  <AuthenticatedApiImage
                    service={service}
                    mediaUrl={organisation.logoUrl}
                    alt={`${organisation.name} logo`}
                    fallbackText={organisation.shortName || organisation.name}
                    className="h-13 w-13 rounded-md"
                    refreshKey={mediaVersion}
                  />
                  <div className="min-w-0">
                    <p className="font-display truncate text-[17px] font-bold text-[#171614]">
                      {organisation.name}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-[#787268]">
                      {organisation.shortName} · {organisation.style}
                    </p>
                  </div>
                </div>
              )}

              <dl className="divide-y divide-[#EDE8DE] text-[13.5px]">
                <div className="flex justify-between gap-4 py-3.5 first:pt-0">
                  <dt className="text-[#787268]">Organisation Name</dt>
                  <dd className="text-right font-semibold text-[#171614]">
                    {organisation.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Martial Arts Style</dt>
                  <dd className="text-right font-semibold text-[#171614]">
                    {organisation.style}
                  </dd>
                </div>
                {organisation.topSenseiName && (
                  <div className="flex justify-between gap-4 py-3.5">
                    <dt className="text-[#787268]">Top Sensei</dt>
                    <dd className="text-right font-semibold text-[#171614]">
                      {organisation.topSenseiName}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Founded</dt>
                  <dd className="text-right font-mono-tabular font-semibold text-[#171614]">
                    {organisation.foundedYear}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Headquarters</dt>
                  <dd className="text-right font-semibold text-[#171614]">
                    {organisation.headquarters}
                  </dd>
                </div>
                {(organisation.contactEmail || organisation.contactPhone) && (
                  <div className="flex justify-between gap-4 py-3.5">
                    <dt className="text-[#787268]">Contact</dt>
                    <dd className="text-right font-medium text-[#171614]">
                      {[organisation.contactEmail, organisation.contactPhone]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                )}
                {organisation.affiliation && (
                  <div className="flex justify-between gap-4 py-3.5">
                    <dt className="text-[#787268]">Affiliation</dt>
                    <dd className="text-right font-medium text-[#171614]">
                      {organisation.affiliation}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-3.5 last:pb-0">
                  <dt className="text-[#787268]">Billing Currency</dt>
                  <dd className="text-right font-mono-tabular font-semibold text-[#171614]">
                    {organisation.currencyCode} ({organisation.currencySymbol})
                  </dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title="Web Administration Access Policy"
              subtitle="Role governance & backend connection status"
            >
              <dl className="divide-y divide-[#EDE8DE] text-[13.5px]">
                <div className="flex justify-between gap-4 py-3.5 first:pt-0">
                  <dt className="text-[#787268]">Authorised Web Roles</dt>
                  <dd className="text-right font-semibold text-[#171614]">
                    Founder, Top Sensei
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Active Perspective</dt>
                  <dd className="text-right font-semibold text-[#911E19]">
                    {currentAdmin.role} · {currentAdmin.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Active Data Mode</dt>
                  <dd className="text-right font-semibold text-[#171614]">
                    {dataMode === 'api'
                      ? 'HTTPS Management API (Live)'
                      : 'DEMO DATA (Isolated Preview)'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Firebase Project</dt>
                  <dd className="text-right font-mono-tabular font-medium text-[#171614]">
                    {runtimeConfig.firebase.projectId || 'Not configured'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Management API URL</dt>
                  <dd
                    className="max-w-[260px] truncate text-right font-mono-tabular text-[12.5px] font-medium text-[#171614]"
                    title={runtimeConfig.apiBaseUrl || 'Not configured'}
                  >
                    {runtimeConfig.apiBaseUrl || 'Not configured'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5">
                  <dt className="text-[#787268]">Authentication Status</dt>
                  <dd className="text-right font-medium text-[#534F49]">
                    {dataMode === 'api'
                      ? 'Signed in via Google (Firebase Auth)'
                      : runtimeConfig.isLiveModeReady
                        ? 'Ready for Google Sign-In'
                        : runtimeConfig.firebase.isConfigured
                          ? 'Firebase Auth Ready (API URL pending)'
                          : 'Pending Firebase Web Config'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3.5 last:pb-0">
                  <dt className="text-[#787268]">App Check</dt>
                  <dd className="text-right font-medium text-[#534F49]">
                    {runtimeConfig.appCheck.isConfigured
                      ? runtimeConfig.appCheck.enforce
                        ? 'Configured (Enforced)'
                        : 'Configured (Enforcement Off)'
                      : 'Optional (Enforcement Off)'}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 border-t border-[#EDE8DE] pt-4">
                {dataMode === 'api' && onSignOut ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex h-9 items-center rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-4 text-[13px] font-semibold text-[#911E19] hover:border-[#B92922] hover:bg-[#FBF1EF] transition-colors cursor-pointer"
                  >
                    Sign out of live session
                  </button>
                ) : (
                  onOpenLiveSignIn && (
                    <button
                      type="button"
                      onClick={onOpenLiveSignIn}
                      className="inline-flex h-9 items-center rounded-md bg-[#171614] px-4 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#2E2B27] transition-colors cursor-pointer"
                    >
                      Open Live Admin Sign-In
                    </button>
                  )
                )}
              </div>
            </SectionCard>

            {/* Android Section 1.3: WhatsApp Template Settings */}
            <SectionCard
              title="WhatsApp Template Settings"
              subtitle="Default lines used in WhatsApp announcements and weekly schedules"
              action={
                <button
                  type="button"
                  disabled={!canManageLiveRecords}
                  title={
                    canManageLiveRecords
                      ? 'Edit WhatsApp template defaults'
                      : 'Sign in with Live API mode to edit template defaults'
                  }
                  onClick={() => setWhatsAppDrawerOpen(true)}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#171614] hover:border-[#171614] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Template</span>
                </button>
              }
            >
              <dl className="divide-y divide-[#EDE8DE] text-[13.5px]">
                <div className="flex justify-between gap-4 py-3 first:pt-0">
                  <dt className="shrink-0 text-[#787268]">Affiliation Line</dt>
                  <dd className="text-right font-medium text-[#171614]">
                    {(organisation.rawProfile?.affiliation || organisation.affiliation || '').trim() ||
                      WHATSAPP_TEMPLATE_FALLBACKS.affiliation}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="shrink-0 text-[#787268]">Greeting Line</dt>
                  <dd className="text-right font-medium text-[#171614]">
                    {(organisation.rawProfile?.announcementGreeting || '').trim() ||
                      WHATSAPP_TEMPLATE_FALLBACKS.announcementGreeting}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="shrink-0 text-[#787268]">Default Uniform</dt>
                  <dd className="text-right font-medium text-[#171614]">
                    {(organisation.rawProfile?.defaultUniform || '').trim() ||
                      WHATSAPP_TEMPLATE_FALLBACKS.defaultUniform}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="shrink-0 text-[#787268]">Default Items to Bring</dt>
                  <dd className="text-right font-medium text-[#171614]">
                    {(organisation.rawProfile?.defaultItemsToBring || '').trim() ||
                      WHATSAPP_TEMPLATE_FALLBACKS.defaultItemsToBring}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3 last:pb-0">
                  <dt className="shrink-0 text-[#787268]">Closing Sign-off</dt>
                  <dd className="text-right font-medium text-[#171614]">
                    {(organisation.rawProfile?.announcementClosing || '').trim() ||
                      WHATSAPP_TEMPLATE_FALLBACKS.announcementClosing}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            {/* Android Section 9: Immediate-Selection Language & Operational Currency Pickers */}
            <SectionCard
              title="Language & Operational Currency"
              subtitle="Immediate-selection organisation settings matching DojoFLOW Android"
            >
              {quickSettingError && (
                <p
                  role="alert"
                  className="mb-4 rounded-md border border-[#EBC4BF] bg-[#FBF1EF] px-3.5 py-2.5 text-[12.5px] font-medium text-[#911E19]"
                >
                  {quickSettingError}
                </p>
              )}

              <div className="space-y-6">
                <div>
                  <p className="text-[13px] font-semibold text-[#171614]">
                    Select Language
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Select Language"
                    className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                  >
                    {ANDROID_APP_LANGUAGES.map((lang) => {
                      const activeLang =
                        (organisation.rawProfile?.language ?? '').trim() ||
                        'English';
                      const checked = activeLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          disabled={
                            !canManageLiveRecords || quickSettingSaving !== null
                          }
                          onClick={() =>
                            void handleQuickOrgPreferenceChange('language', lang)
                          }
                          className={`flex items-center justify-between rounded-md border px-3.5 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                            checked
                              ? 'border-[#B92922] bg-[#FBF1EF] text-[#911E19]'
                              : 'border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#171614] hover:text-[#171614]'
                          }`}
                        >
                          <span>{lang}</span>
                          <span
                            className={`h-2.5 w-2.5 rounded-full border ${
                              checked
                                ? 'border-[#B92922] bg-[#B92922]'
                                : 'border-[#CFC7B8]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-[#EDE8DE] pt-5">
                  <p className="text-[13px] font-semibold text-[#171614]">
                    Select Operational Currency
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Select Operational Currency"
                    className="mt-2.5 space-y-2"
                  >
                    {SETTINGS_SUPPORTED_CURRENCIES.map((item) => {
                      const checked =
                        organisation.currencyCode.trim().toUpperCase() ===
                        item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          disabled={
                            !canManageLiveRecords || quickSettingSaving !== null
                          }
                          onClick={() =>
                            void handleQuickOrgPreferenceChange(
                              'currency',
                              item.code,
                            )
                          }
                          className={`flex w-full items-center justify-between rounded-md border px-3.5 py-2.5 text-left text-[13px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                            checked
                              ? 'border-[#B92922] bg-[#FBF1EF] text-[#911E19]'
                              : 'border-[#E6E0D5] bg-[#FFFFFF] text-[#534F49] hover:border-[#171614] hover:text-[#171614]'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                              checked
                                ? 'border-[#B92922] bg-[#B92922]'
                                : 'border-[#CFC7B8]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </SectionCard>
          </div>
        );
    }
  };

  return (
    <div className="space-y-7">
      {/* Editorial Module Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E6E0D5] pb-6 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#534F49] hover:text-[#B92922] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </button>

          <h1 className="font-display mt-2.5 text-[28px] font-bold tracking-[-0.02em] text-[#171614] sm:text-[32px]">
            {meta.label}
          </h1>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#534F49]">
            {meta.description}
          </p>
        </div>

        <p className="shrink-0 text-[13px] font-medium text-[#787268]">
          <span>Scope: {selectedDojoName}</span>
          <span aria-hidden="true"> · </span>
          <span className={dataMode === 'demo' ? 'font-semibold text-[#911E19]' : ''}>
            {dataMode === 'api' ? 'HTTPS Management API' : 'DEMO DATA'}
          </span>
        </p>
      </div>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {renderModuleBody()}

      {/* Milestone 1 Slide-Over Drawers & Lifecycle Confirmation Dialog */}
      {moduleId === 'settings' && canManageLiveRecords && (
        <>
          <OrganisationSettingsDrawer
            open={orgDrawerOpen}
            service={service}
            orgId={activeOrgId}
            organisation={organisation}
            mediaVersion={mediaVersion}
            onClose={() => setOrgDrawerOpen(false)}
            onSaved={async (message) => {
              await onDataMutated?.();
              showSuccessToast(message);
            }}
            onLogoUploaded={async () => {
              await onDataMutated?.({ mediaChanged: true });
              showSuccessToast('Organisation logo updated.');
            }}
          />

          <WhatsAppTemplateDrawer
            open={whatsAppDrawerOpen}
            service={service}
            orgId={activeOrgId}
            organisation={organisation}
            onClose={() => setWhatsAppDrawerOpen(false)}
            onSaved={async (message) => {
              await onDataMutated?.();
              showSuccessToast(message);
            }}
          />
        </>
      )}

      {moduleId === 'dojos' && canManageLiveRecords && (
        <>
          <DojoFormDrawer
            open={dojoDrawer.open}
            mode={dojoDrawer.mode}
            dojo={dojoDrawer.dojo}
            existingDojos={dojos}
            service={service}
            orgId={activeOrgId}
            currencySymbol={organisation.currencySymbol}
            mediaVersion={mediaVersion}
            onClose={() =>
              setDojoDrawer((prev) => ({ ...prev, open: false }))
            }
            onSaved={async (message) => {
              await onDataMutated?.();
              showSuccessToast(message);
            }}
            onLogoUploaded={async (item) => {
              if (item?.mediaUrl) {
                setDojoDrawer((prev) =>
                  prev.dojo
                    ? { ...prev, dojo: { ...prev.dojo, logoUrl: item.mediaUrl } }
                    : prev,
                );
              }
              await onDataMutated?.({ mediaChanged: true });
              showSuccessToast('Dojo logo updated.');
            }}
          />

          <ConfirmDialog
            open={archiveTarget !== null}
            title={
              archiveTarget &&
              (archiveTarget.apiStatus === 'inactive' ||
                archiveTarget.status === 'Inactive')
                ? `Reactivate "${archiveTarget.name}"?`
                : `Archive "${archiveTarget?.name ?? 'Dojo'}"?`
            }
            description={
              archiveTarget &&
              (archiveTarget.apiStatus === 'inactive' ||
                archiveTarget.status === 'Inactive')
                ? 'This branch will be restored to Active (Operating) status across web and mobile.'
                : 'This marks the branch as Inactive (Archived) without deleting any linked students, attendance logs, payments, or belt promotions.'
            }
            note="Permanent dojo deletion is intentionally disabled until backend dependency checks are verified."
            confirmLabel={
              archiveTarget &&
              (archiveTarget.apiStatus === 'inactive' ||
                archiveTarget.status === 'Inactive')
                ? 'Reactivate Dojo'
                : 'Archive Dojo'
            }
            tone={
              archiveTarget &&
              (archiveTarget.apiStatus === 'inactive' ||
                archiveTarget.status === 'Inactive')
                ? 'neutral'
                : 'danger'
            }
            submitting={archiveSubmitting}
            error={archiveError}
            onConfirm={handleConfirmDojoStatusToggle}
            onCancel={() => {
              if (!archiveSubmitting) {
                setArchiveError(null);
                setArchiveTarget(null);
              }
            }}
          />
        </>
      )}

      {/* Milestone 2 Student Slide-Over Drawer & Archive/Reactivate Modal */}
      {moduleId === 'students' && canManageStudents && (
        <>
          <StudentFormDrawer
            open={studentDrawer.open}
            mode={studentDrawer.mode}
            student={studentDrawer.student}
            dojos={dojos}
            selectedDojoId={selectedDojoId}
            loadedStudents={moduleState.data?.students ?? []}
            service={service}
            orgId={activeOrgId}
            mediaVersion={mediaVersion}
            onClose={() =>
              setStudentDrawer((prev) => ({ ...prev, open: false }))
            }
            onSaved={async (message, options) => {
              await onDataMutated?.();
              moduleState.retry();
              showSuccessToast(message, options?.detail);
              if (options?.openEditStudent) {
                setStudentDrawer({
                  open: true,
                  mode: 'edit',
                  student: options.openEditStudent,
                });
              }
            }}
            onPhotoUploaded={async (item) => {
              if (item?.mediaUrl) {
                setStudentDrawer((prev) =>
                  prev.student
                    ? {
                        ...prev,
                        student: { ...prev.student, photoUrl: item.mediaUrl },
                      }
                    : prev,
                );
              }
              await onDataMutated?.({ mediaChanged: true });
              moduleState.retry();
              showSuccessToast('Student photo updated.');
            }}
          />

          <StudentArchiveDialog
            student={studentArchiveTarget}
            submitting={studentArchiveSubmitting}
            error={studentArchiveError}
            onConfirm={handleConfirmStudentStatusToggle}
            onCancel={() => {
              if (!studentArchiveSubmitting) {
                setStudentArchiveError(null);
                setStudentArchiveTarget(null);
              }
            }}
          />
        </>
      )}

      {/* Android Section 4.1: Tournament / Championship Event Drawer */}
      {moduleId === 'events' && canManageTournaments && (
        <TournamentFormDrawer
          open={tournamentDrawer.open}
          mode={tournamentDrawer.mode}
          tournament={tournamentDrawer.tournament}
          selectedDojoId={selectedDojoId}
          organisationName={organisation.name}
          service={service}
          orgId={activeOrgId}
          mediaVersion={mediaVersion}
          onClose={() =>
            setTournamentDrawer((prev) => ({ ...prev, open: false }))
          }
          onSaved={async (message, options) => {
            await onDataMutated?.();
            moduleState.retry();
            showSuccessToast(message);
            if (options?.openEditTournament) {
              setTournamentDrawer({
                open: true,
                mode: 'edit',
                tournament: options.openEditTournament,
              });
            }
          }}
          onPosterUploaded={async (item) => {
            if (item?.mediaUrl) {
              setTournamentDrawer((prev) =>
                prev.tournament
                  ? {
                      ...prev,
                      tournament: {
                        ...prev.tournament,
                        posterUrl: item.mediaUrl,
                      },
                    }
                  : prev,
              );
            }
            await onDataMutated?.({ mediaChanged: true });
            moduleState.retry();
            showSuccessToast('Tournament poster updated.');
          }}
        />
      )}

      {/* Android Sections 5.1, 5.2, 5.3, 5.4, 5.5 & 6.1 (Schedules) */}
      {moduleId === 'schedules' && (
        <>
          {canManageSchedules && (
            <>
              <ClassScheduleFormDrawer
                open={scheduleDrawer.open}
                mode={scheduleDrawer.mode}
                schedule={scheduleDrawer.schedule}
                dojos={dojos}
                selectedDojoId={selectedDojoId}
                defaultInstructorName={organisation.topSenseiName || ''}
                service={service}
                orgId={activeOrgId}
                onClose={() =>
                  setScheduleDrawer((prev) => ({ ...prev, open: false }))
                }
                onSaved={async (message) => {
                  await onDataMutated?.();
                  moduleState.retry();
                  showSuccessToast(message);
                }}
                onPartialRefresh={async () => {
                  await onDataMutated?.();
                  moduleState.retry();
                }}
              />

              <WeeklyScheduleDrawer
                open={weeklyDrawerOpen}
                dojos={dojos}
                selectedDojoId={selectedDojoId}
                organisation={organisation}
                service={service}
                orgId={activeOrgId}
                onClose={() => setWeeklyDrawerOpen(false)}
                onSaved={async (message) => {
                  await onDataMutated?.();
                  moduleState.retry();
                  showSuccessToast(message);
                }}
                onPartialRefresh={async () => {
                  await onDataMutated?.();
                  moduleState.retry();
                }}
              />
            </>
          )}

          {canPublishNotices && (
            <PublishNoticeDrawer
              open={noticeDrawerOpen}
              dojos={dojos}
              selectedDojoId={selectedDojoId}
              service={service}
              orgId={activeOrgId}
              onClose={() => setNoticeDrawerOpen(false)}
              onSaved={async (message) => {
                await onDataMutated?.();
                showSuccessToast(message);
              }}
            />
          )}

          {canMarkAttendance && (
            <SessionAttendanceDrawer
              open={attendanceDrawer.open}
              schedule={attendanceDrawer.schedule}
              availableSchedules={moduleState.data?.schedules ?? []}
              service={service}
              orgId={activeOrgId}
              onClose={() =>
                setAttendanceDrawer({ open: false, schedule: null })
              }
              onSaved={async (message) => {
                await onDataMutated?.();
                showSuccessToast(message);
              }}
            />
          )}
        </>
      )}

      {/* Android Section 5.4: Publish Class Notice from Announcements */}
      {moduleId === 'announcements' && canPublishNotices && (
        <PublishNoticeDrawer
          open={noticeDrawerOpen}
          dojos={dojos}
          selectedDojoId={selectedDojoId}
          service={service}
          orgId={activeOrgId}
          onClose={() => setNoticeDrawerOpen(false)}
          onSaved={async (message) => {
            await onDataMutated?.();
            moduleState.retry();
            showSuccessToast(message);
          }}
        />
      )}

      {/* Android Section 6.1: Mark Session Attendance from Attendance */}
      {moduleId === 'attendance' && canMarkAttendance && (
        <SessionAttendanceDrawer
          open={attendanceDrawer.open}
          schedule={attendanceDrawer.schedule}
          availableSchedules={moduleState.data?.schedules ?? []}
          schedulesIncomplete={moduleState.data?.schedulesComplete === false}
          service={service}
          orgId={activeOrgId}
          onClose={() => setAttendanceDrawer({ open: false, schedule: null })}
          onSaved={async (message) => {
            await onDataMutated?.();
            moduleState.retry();
            showSuccessToast(message);
          }}
        />
      )}

      {/* Android Section 7.1: Record Fee Payment */}
      {moduleId === 'fees' && canRecordPayments && (
        <RecordPaymentDrawer
          open={paymentDrawerOpen}
          selectedDojoId={selectedDojoId}
          organisation={organisation}
          service={service}
          orgId={activeOrgId}
          onClose={() => setPaymentDrawerOpen(false)}
          onSaved={async (message) => {
            await onDataMutated?.();
            moduleState.retry();
            showSuccessToast(message);
          }}
        />
      )}
    </div>
  );
};
