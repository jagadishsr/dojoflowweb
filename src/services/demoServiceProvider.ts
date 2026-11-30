import {
  DEMO_ADMIN_PROFILES,
  DEMO_ANNOUNCEMENTS,
  DEMO_ATTENDANCE_SERIES,
  DEMO_DOJOS,
  DEMO_FEE_LEDGER,
  DEMO_INSTRUCTORS,
  DEMO_NOTIFICATIONS,
  DEMO_ORGANISATION,
  DEMO_RECENT_ACTIVITIES,
  DEMO_STUDENTS,
  DEMO_UPCOMING_CLASSES,
  DEMO_UPCOMING_EVENTS,
} from '../data/demoData';
import { ApiRecord, ReportResponse, ReportType } from '../types/api';
import {
  AttendanceDailyPoint,
  DashboardSnapshot,
} from '../types/viewModels';
import { DojoFlowApiError } from './httpClient';
import { DojoFlowDataService, ServiceRequestOptions, SessionContext } from './types';
import { formatMonthYear } from '../utils/formatters';

/**
 * Isolated Demo Data Service Provider
 *
 * Used strictly when `VITE_DOJOFLOW_DATA_MODE=demo`.
 * Preserves full Stage 1 preview functionality behind the async
 * `DojoFlowDataService` contract without mixing with live API data.
 */

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DojoFlowApiError({
      status: 0,
      code: 'ABORTED',
      message: 'Request was cancelled.',
      retryable: false,
    });
  }
}

function buildScopedAttendanceSeries(selectedDojoId: string): AttendanceDailyPoint[] {
  if (selectedDojoId === 'all') {
    return DEMO_ATTENDANCE_SERIES;
  }
  return DEMO_ATTENDANCE_SERIES.map((point) => {
    const branch = point.byDojo[selectedDojoId] ?? { attended: 0, scheduled: 0 };
    return {
      ...point,
      attended: branch.attended,
      scheduled: branch.scheduled,
    };
  });
}

export function createDemoServiceProvider(): DojoFlowDataService {
  return {
    mode: 'demo',

    async getSessionContext(options?: ServiceRequestOptions): Promise<SessionContext> {
      assertNotAborted(options?.signal);
      return {
        adminProfiles: DEMO_ADMIN_PROFILES,
        activeAdmin: DEMO_ADMIN_PROFILES[0],
        organisations: [{ id: DEMO_ORGANISATION.id, name: DEMO_ORGANISATION.name }],
        activeOrgId: DEMO_ORGANISATION.id,
      };
    },

    async getOrganisation(_orgId?: string, options?: ServiceRequestOptions) {
      assertNotAborted(options?.signal);
      return DEMO_ORGANISATION;
    },

    async getDojos(_orgId?: string, options?: ServiceRequestOptions) {
      assertNotAborted(options?.signal);
      return { items: DEMO_DOJOS, nextCursor: null };
    },

    async getNotifications(_orgId?: string, options?: ServiceRequestOptions) {
      assertNotAborted(options?.signal);
      return DEMO_NOTIFICATIONS;
    },

    async getDashboardSnapshot(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ): Promise<DashboardSnapshot> {
      assertNotAborted(options?.signal);

      const scopedDojos =
        selectedDojoId === 'all'
          ? DEMO_DOJOS
          : DEMO_DOJOS.filter((d) => d.id === selectedDojoId);

      const selectedDojoName =
        selectedDojoId === 'all'
          ? 'All Dojos'
          : scopedDojos[0]?.name ?? 'All Dojos';

      const totalKaratekas = scopedDojos.reduce((acc, d) => acc + d.totalKaratekas, 0);
      const activeKaratekas = scopedDojos.reduce((acc, d) => acc + d.activeKaratekas, 0);
      const activeDojos = scopedDojos.filter((d) => d.status === 'Operating').length;
      const totalMatAreas = scopedDojos.reduce((acc, d) => acc + d.matAreas, 0);
      const todayAttended = scopedDojos.reduce((acc, d) => acc + d.todayAttended, 0);
      const todayExpected = scopedDojos.reduce((acc, d) => acc + d.todayExpected, 0);
      const classesToday = scopedDojos.reduce((acc, d) => acc + d.classesToday, 0);
      const feeCollected = scopedDojos.reduce(
        (acc, d) => acc + d.monthlyFeeCollected,
        0,
      );
      const feeExpected = scopedDojos.reduce(
        (acc, d) => acc + d.monthlyFeeExpected,
        0,
      );

      const activeKaratekaRate =
        totalKaratekas > 0
          ? Math.round((activeKaratekas / totalKaratekas) * 1000) / 10
          : 0;
      const todayAttendanceRate =
        todayExpected > 0
          ? Math.round((todayAttended / todayExpected) * 1000) / 10
          : 0;
      const feeCollectionRate =
        feeExpected > 0
          ? Math.round((feeCollected / feeExpected) * 1000) / 10
          : 0;

      const deltaByScope =
        selectedDojoId === 'all'
          ? '+18 this month'
          : `+${Math.max(2, Math.round(totalKaratekas * 0.03))} this month`;

      const upcomingClasses =
        selectedDojoId === 'all'
          ? DEMO_UPCOMING_CLASSES
          : DEMO_UPCOMING_CLASSES.filter((c) => c.dojoId === selectedDojoId);

      const upcomingEvents =
        selectedDojoId === 'all'
          ? DEMO_UPCOMING_EVENTS
          : DEMO_UPCOMING_EVENTS.filter(
              (e) => e.dojoId === 'all' || e.dojoId === selectedDojoId,
            );

      const recentActivities =
        selectedDojoId === 'all'
          ? DEMO_RECENT_ACTIVITIES
          : DEMO_RECENT_ACTIVITIES.filter((a) => a.dojoId === selectedDojoId);

      const scopedInstructors =
        selectedDojoId === 'all'
          ? DEMO_INSTRUCTORS
          : DEMO_INSTRUCTORS.filter((i) => i.primaryDojoId === selectedDojoId);

      const scopedStudents =
        selectedDojoId === 'all'
          ? DEMO_STUDENTS
          : DEMO_STUDENTS.filter((s) => s.dojoId === selectedDojoId);

      const scopedFees =
        selectedDojoId === 'all'
          ? DEMO_FEE_LEDGER
          : DEMO_FEE_LEDGER.filter((f) => f.dojoId === selectedDojoId);

      const gradingEventsCount = upcomingEvents.filter(
        (e) => e.kind === 'Grading',
      ).length;

      // 7-month demo growth progression scaled consistently to scopedDojos.totalKaratekas
      const now = new Date();
      const shortMonths = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      const monthlyAdditions = [10, 12, 16, 14, 21, 15, 24].map((base) =>
        selectedDojoId === 'all'
          ? base
          : Math.max(1, Math.round((base * totalKaratekas) / 590)),
      );
      const totalAdded7m = monthlyAdditions.reduce((a, b) => a + b, 0);
      let runningRoster = Math.max(0, totalKaratekas - totalAdded7m);
      const studentGrowthSeries = monthlyAdditions.map((added, idx) => {
        const offset = idx - (monthlyAdditions.length - 1);
        const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        runningRoster += added;
        return {
          monthKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
          label: `${shortMonths[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`,
          newEnrollments: added,
          cumulativeStudents: runningRoster,
        };
      });

      const beltMap = new Map<string, number>();
      for (const stu of scopedStudents) {
        beltMap.set(stu.beltColor, (beltMap.get(stu.beltColor) ?? 0) + 1);
      }
      const beltDistribution = Array.from(beltMap.entries())
        .map(([belt, count]) => ({ belt, count }))
        .sort((a, b) => b.count - a.count);

      const billingCycleLabel = `${formatMonthYear(new Date())} cycle`;
      const feeSummary = {
        collected: feeCollected,
        expected: feeExpected,
        collectionRate: feeCollectionRate,
        settledCount: scopedFees.filter((f) => f.status === 'Settled').length,
        pendingCount: scopedFees.filter((f) => f.status === 'Pending').length,
        overdueCount: scopedFees.filter((f) => f.status === 'Overdue').length,
        totalReceipts: scopedFees.length,
        billingCycleLabel,
        byDojo: scopedDojos.map((d) => ({
          dojoId: d.id,
          dojoName: d.name,
          collected: d.monthlyFeeCollected,
          expected: d.monthlyFeeExpected,
          receiptCount: DEMO_FEE_LEDGER.filter((f) => f.dojoId === d.id).length,
        })),
      };

      const scopedSeries = buildScopedAttendanceSeries(selectedDojoId);
      const demoPresent = scopedSeries.reduce((sum, p) => sum + p.attended, 0);
      const demoScheduled = scopedSeries.reduce((sum, p) => sum + p.scheduled, 0);
      const demoMissed = Math.max(0, demoScheduled - demoPresent);
      const demoLate = Math.round(demoMissed * 0.42);
      const demoAbsent = Math.max(0, demoMissed - demoLate);
      const attendanceSummary = {
        ratePercent:
          demoScheduled > 0
            ? Math.round((demoPresent / demoScheduled) * 100)
            : 0,
        presentCount: demoPresent,
        lateCount: demoLate,
        absentCount: demoAbsent,
        totalRecords: demoScheduled,
      };

      return {
        selectedDojoId,
        selectedDojoName,
        metrics: {
          totalKaratekas,
          karatekasDeltaLabel: deltaByScope,
          activeKaratekaRate,
          totalInstructors: scopedInstructors.length,
          gradingCount: gradingEventsCount,
          activeDojos,
          totalDojos: scopedDojos.length,
          totalMatAreas,
          todayAttended,
          todayExpected,
          todayAttendanceRate,
          classesToday,
          feeCollected,
          feeExpected,
          feeCollectionRate,
          billingCycleLabel,
        },
        attendanceSeries: scopedSeries,
        attendanceSummary,
        studentGrowthSeries,
        beltDistribution,
        feeSummary,
        upcomingClasses,
        upcomingEvents,
        recentActivities,
      };
    },

    async getStudents(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items =
        selectedDojoId === 'all'
          ? DEMO_STUDENTS
          : DEMO_STUDENTS.filter((s) => s.dojoId === selectedDojoId);
      return { items, nextCursor: null };
    },

    async getInstructors(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items =
        selectedDojoId === 'all'
          ? DEMO_INSTRUCTORS
          : DEMO_INSTRUCTORS.filter((i) => i.primaryDojoId === selectedDojoId);
      return { items, nextCursor: null };
    },

    async getSchedules(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items =
        selectedDojoId === 'all'
          ? DEMO_UPCOMING_CLASSES
          : DEMO_UPCOMING_CLASSES.filter((c) => c.dojoId === selectedDojoId);
      return { items, nextCursor: null };
    },

    async getAttendance(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      return {
        items: buildScopedAttendanceSeries(selectedDojoId),
        nextCursor: null,
      };
    },

    async getFeeLedger(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items =
        selectedDojoId === 'all'
          ? DEMO_FEE_LEDGER
          : DEMO_FEE_LEDGER.filter((f) => f.dojoId === selectedDojoId);
      return { items, nextCursor: null };
    },

    async getGrading(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items = DEMO_UPCOMING_EVENTS.filter(
        (e) =>
          e.kind === 'Grading' &&
          (selectedDojoId === 'all' ||
            e.dojoId === 'all' ||
            e.dojoId === selectedDojoId),
      );
      return { items, nextCursor: null };
    },

    async getTournaments(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items = DEMO_UPCOMING_EVENTS.filter(
        (e) =>
          e.kind === 'Tournament' &&
          (selectedDojoId === 'all' ||
            e.dojoId === 'all' ||
            e.dojoId === selectedDojoId),
      );
      return { items, nextCursor: null };
    },

    async getAnnouncements(
      selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ) {
      assertNotAborted(options?.signal);
      const items =
        selectedDojoId === 'all'
          ? DEMO_ANNOUNCEMENTS
          : DEMO_ANNOUNCEMENTS.filter(
              (a) => a.dojoId === 'all' || a.dojoId === selectedDojoId,
            );
      return { items, nextCursor: null };
    },

    async getReport(
      reportType: ReportType,
      _selectedDojoId: string,
      _orgId?: string,
      options?: ServiceRequestOptions,
    ): Promise<ReportResponse<ApiRecord>> {
      assertNotAborted(options?.signal);
      return {
        reportType,
        generatedAt: new Date().toISOString(),
        items: [],
        nextCursor: null,
      };
    },
  };
}
