import {
  ApiAdminRole,
  ClassScheduleDto,
  DashboardCountsDto,
  DojoStatus,
  StudentStatus,
  TournamentDto,
  UpdateOrganizationRequest,
  UpdateStudentRequest,
} from './api';

/**
 * DojoFLOW Web — UI View Models
 *
 * Strictly separated from wire API DTOs (`src/types/api.ts`).
 * Explicit DTO-to-view-model mappers (`src/mappers/dojoFlowMappers.ts`) convert
 * API payloads into these presentation shapes so UI components stay decoupled
 * from backend serialization formats.
 */

export type AdminRole = 'Founder' | 'Top Sensei';

export type NavigationModuleId =
  | 'dashboard'
  | 'dojos'
  | 'students'
  | 'instructors'
  | 'schedules'
  | 'attendance'
  | 'fees'
  | 'grading'
  | 'events'
  | 'announcements'
  | 'reports'
  | 'settings';

export interface NavigationItem {
  id: NavigationModuleId;
  label: string;
  section: 'core' | 'operations' | 'progression' | 'administration';
  description: string;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AdminProfile {
  id: string;
  name: string;
  honorificTitle: string;
  role: AdminRole;
  apiRole?: ApiAdminRole;
  rank: string;
  email: string;
  initials: string;
  assignedScope: string;
}

export interface Organisation {
  id: string;
  name: string;
  shortName: string;
  style: string;
  foundedYear: number | string;
  headquarters: string;
  currencySymbol: string;
  currencyCode: string;
  logoUrl?: string;
  /** Exact optional profile fields from OrganizationDto for display and PATCH diffing */
  contactEmail?: string;
  contactPhone?: string;
  topSenseiName?: string;
  website?: string;
  affiliation?: string;
  rawProfile?: UpdateOrganizationRequest;
}

export interface Dojo {
  id: string;
  code: string;
  name: string;
  cityArea: string;
  address: string;
  leadInstructor: string;
  totalKaratekas: number;
  activeKaratekas: number;
  todayAttended: number;
  todayExpected: number;
  monthlyFeeCollected: number;
  monthlyFeeExpected: number;
  classesToday: number;
  matAreas: number;
  status: 'Operating' | 'Maintenance' | 'Inactive';
  logoUrl?: string;
  /** Exact optional editable fields from DojoDto for Milestone 1 Create/Edit/Archive */
  apiStatus?: DojoStatus;
  shortName?: string;
  locality?: string;
  city?: string;
  cityCode?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  contactNumber?: string;
  email?: string;
  openingDate?: string;
  assignedShihanUids?: string[];
  monthlyFee?: number;
  quarterlyFee?: number;
  halfYearlyFee?: number;
  annuallyFee?: number;
}

export interface AttendanceDailyPoint {
  dateIso: string;
  label: string;
  shortDay: string;
  attended: number;
  scheduled: number;
  isToday?: boolean;
  byDojo: Record<string, { attended: number; scheduled: number }>;
}

export interface ClassSession {
  id: string;
  dojoId: string;
  dojoName: string;
  dayBucket: 'Today' | 'Tomorrow' | 'Scheduled';
  startTime: string;
  endTime: string;
  title: string;
  discipline: string;
  instructorName: string;
  beltRange: string;
  enrolled: number;
  capacity: number;
  status: 'Scheduled' | 'In Progress' | 'Check-in Open';
  rawSchedule?: ClassScheduleDto;
}

export interface GradingOrTournamentEvent {
  id: string;
  kind: 'Grading' | 'Tournament';
  title: string;
  dateLabel: string;
  monthShort: string;
  dayNumber: string;
  dojoId: string | 'all';
  venue: string;
  participantsCount: number;
  participantsLabel: string;
  chiefExaminerOrHost: string;
  statusLabel: string;
  highlightNote: string;
  posterUrl?: string;
  rawTournament?: TournamentDto;
}

export interface ActivityItem {
  id: string;
  dojoId: string;
  dojoName: string;
  category: 'Attendance' | 'Fees' | 'Grading' | 'Enrollment' | 'Schedule';
  summary: string;
  detail: string;
  actor: string;
  timestampLabel: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  dojoName: string;
  timeAgo: string;
  read: boolean;
  priority: 'Standard' | 'Attention';
  targetModule: NavigationModuleId;
}

export interface StudentRecord {
  id: string;
  memberId: string;
  name: string;
  dojoId: string;
  dojoName: string;
  beltColor: string;
  rankLabel: string;
  attendanceRate30d: number | null;
  feeStatus: 'Paid' | 'Pending' | 'Overdue' | string;
  lastSession: string;
  status?: string;
  photoUrl?: string;
  /** Exact optional fields from StudentDto for Milestone 2 Create/Edit/Archive */
  apiStatus?: StudentStatus;
  rollNumber?: string;
  feePlan?: string;
  batchClass?: string;
  email?: string;
  studentMobile?: string;
  parentGuardianMobile?: string;
  dateOfBirth?: string;
  admissionDate?: string;
  leavingDate?: string;
  leavingReason?: string;
  managingDojoId?: string;
  rawProfile?: UpdateStudentRequest;
}

export interface InstructorRecord {
  id: string;
  name: string;
  rank: string;
  designation: string;
  primaryDojoId: string;
  primaryDojoName: string;
  weeklyClasses: number | null;
  activeStudents: number | null;
  certificationStatus: 'Current' | 'Renewal Due' | string;
}

export interface FeeLedgerItem {
  id: string;
  invoiceNo: string;
  studentName: string;
  dojoId: string;
  dojoName: string;
  planName: string;
  amount: number;
  currencySymbol?: string;
  dueDate: string;
  status: 'Settled' | 'Pending' | 'Overdue' | string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  audience: string;
  dojoId: string | 'all';
  dojoName: string;
  publishedBy: string;
  publishedDate: string;
  readRate: string;
  message?: string;
}

export interface StudentGrowthPoint {
  monthKey: string;
  label: string;
  newEnrollments: number;
  cumulativeStudents: number;
}

export interface BeltDistributionItem {
  belt: string;
  count: number;
}

export interface DashboardFeeDojoBreakdown {
  dojoId: string;
  dojoName: string;
  collected: number;
  expected: number;
  receiptCount: number;
}

export interface DashboardFeeSummary {
  collected: number;
  expected: number;
  collectionRate: number;
  settledCount: number;
  pendingCount: number;
  overdueCount: number;
  totalReceipts: number;
  billingCycleLabel: string;
  byDojo: DashboardFeeDojoBreakdown[];
}

export interface DashboardSummaryMetrics {
  totalKaratekas: number;
  karatekasDeltaLabel: string;
  activeKaratekaRate: number;
  totalInstructors?: number;
  gradingCount?: number;
  activeDojos: number;
  totalDojos: number;
  totalMatAreas: number;
  todayAttended: number;
  todayExpected: number;
  todayAttendanceRate: number;
  classesToday: number;
  feeCollected: number;
  feeExpected: number;
  feeCollectionRate: number;
  billingCycleLabel: string;
  /** Present when populated from the live HTTPS Management API /dashboard counts endpoint */
  apiCounts?: DashboardCountsDto;
  generatedAt?: string;
}

export interface AttendanceSummaryMetrics {
  ratePercent: number;
  presentCount: number;
  /** Null when the live Management API AttendanceSessionDto does not track late arrivals. */
  lateCount: number | null;
  absentCount: number;
  totalRecords: number;
}

export interface DashboardSnapshot {
  selectedDojoId: string;
  selectedDojoName: string;
  metrics: DashboardSummaryMetrics;
  attendanceSeries: AttendanceDailyPoint[];
  attendanceSummary?: AttendanceSummaryMetrics;
  studentGrowthSeries?: StudentGrowthPoint[];
  beltDistribution?: BeltDistributionItem[];
  feeSummary?: DashboardFeeSummary;
  upcomingClasses: ClassSession[];
  upcomingEvents: GradingOrTournamentEvent[];
  recentActivities: ActivityItem[];
}
