import { resolveApiMediaUrl } from '../config/env';
import {
  AnnouncementDto,
  ApiAdminRole,
  AttendanceSessionDto,
  BeltPromotionDto,
  ClassScheduleDto,
  DashboardResponse,
  DojoDto,
  FirestoreTimestampJson,
  InstructorAccountDto,
  OrganizationDto,
  PaymentDto,
  ScheduleEntryDto,
  SessionResponse,
  StudentDto,
  TournamentDto,
} from '../types/api';
import {
  ActivityItem,
  AdminProfile,
  AdminRole,
  AnnouncementRecord,
  AttendanceDailyPoint,
  ClassSession,
  DashboardSnapshot,
  Dojo,
  FeeLedgerItem,
  GradingOrTournamentEvent,
  InstructorRecord,
  Organisation,
  StudentRecord,
} from '../types/viewModels';
import {
  formatCurrencyAmount,
  formatDateDDMMMYYYY,
  formatDateStringDDMMMYYYY,
  formatIsoDateLocal,
  parseStrictCalendarDate,
} from '../utils/formatters';

/**
 * Explicit DTO-to-View-Model Mappers
 *
 * Converts exact DojoFLOW Android / HTTPS Management API DTOs into existing UI view models.
 * - Preserves raw domain strings (such as belt labels) instead of inventing/normalizing enums.
 * - Tolerates missing optional legacy Firestore fields.
 * - Handles Firestore `{ _seconds, _nanoseconds }` timestamp objects safely.
 * - Does not fabricate unimplemented server-side aggregates.
 */

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
  JPY: '¥',
  AUD: 'A$',
};

const SHORT_MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
];

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function mapApiAdminRoleToLabel(role: ApiAdminRole): AdminRole {
  return role === 'founder' ? 'Founder' : 'Top Sensei';
}

export function getCurrencySymbol(currencyCode?: string): string {
  if (!currencyCode) return CURRENCY_SYMBOL_MAP.INR;
  const upper = currencyCode.trim().toUpperCase();
  return CURRENCY_SYMBOL_MAP[upper] ?? `${upper} `;
}

export function firestoreTimestampToDate(
  ts?: FirestoreTimestampJson | null,
): Date | null {
  if (!ts || typeof ts._seconds !== 'number' || !Number.isFinite(ts._seconds)) {
    return null;
  }
  const nanos =
    typeof ts._nanoseconds === 'number' && Number.isFinite(ts._nanoseconds)
      ? ts._nanoseconds
      : 0;
  return new Date(ts._seconds * 1000 + Math.floor(nanos / 1_000_000));
}

export function formatFirestoreTimestamp(
  ts?: FirestoreTimestampJson | null,
): string {
  const date = firestoreTimestampToDate(ts);
  if (!date) return '—';
  return formatDateDDMMMYYYY(date);
}

function parseDisplayDateParts(dateStr?: string): {
  monthShort: string;
  dayNumber: string;
  dateLabel: string;
} {
  if (!dateStr || !dateStr.trim()) {
    return { monthShort: 'TBD', dayNumber: '--', dateLabel: 'Date not set' };
  }
  const strict = parseStrictCalendarDate(dateStr);
  const parsed = strict ?? new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    const monthShort = SHORT_MONTHS[parsed.getMonth()] ?? 'TBD';
    const dayNumber = String(parsed.getDate()).padStart(2, '0');
    return {
      monthShort,
      dayNumber,
      dateLabel: formatDateDDMMMYYYY(parsed),
    };
  }
  return {
    monthShort: 'DATE',
    dayNumber: '--',
    dateLabel: dateStr,
  };
}

function inferBeltBarColor(rawBelt?: string): string {
  const lower = (rawBelt ?? '').toLowerCase();
  if (lower.includes('black') || lower.includes('dan')) return 'Black';
  if (lower.includes('brown')) return 'Brown';
  if (lower.includes('purple')) return 'Purple';
  if (lower.includes('blue')) return 'Blue';
  if (lower.includes('green')) return 'Green';
  if (lower.includes('orange')) return 'Orange';
  if (lower.includes('yellow')) return 'Yellow';
  return 'White';
}

function computeInitials(label: string): string {
  const words = label
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'DF';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function parseScheduleEntriesJson(entriesJson?: string): ScheduleEntryDto[] {
  if (!entriesJson || !entriesJson.trim()) return [];
  try {
    const parsed = JSON.parse(entriesJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is ScheduleEntryDto =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof entry.dayOrDate === 'string' &&
        typeof entry.sessionTime === 'string' &&
        typeof entry.activity === 'string' &&
        typeof entry.isNoClass === 'boolean',
    );
  } catch {
    return [];
  }
}

export interface AuthenticatedUserIdentity {
  displayName?: string | null;
  email?: string | null;
}

export function mapSessionToAdminProfile(
  session: SessionResponse,
  organization?: OrganizationDto,
  authUser?: AuthenticatedUserIdentity | null,
): AdminProfile {
  const roleLabel = mapApiAdminRoleToLabel(session.role);
  const resolvedName =
    (session.role === 'top_sensei' && organization?.topSenseiName?.trim()) ||
    authUser?.displayName?.trim() ||
    authUser?.email?.split('@')[0]?.trim() ||
    roleLabel;

  const orgCount = session.organisations.length;
  const scopeLabel =
    orgCount === 1
      ? session.organisations[0].name
      : `${orgCount} authorised organisations`;

  return {
    id: session.uid,
    name: resolvedName,
    honorificTitle: '',
    role: roleLabel,
    apiRole: session.role,
    rank: roleLabel,
    email: authUser?.email?.trim() || organization?.contactEmail?.trim() || '',
    initials: computeInitials(resolvedName),
    assignedScope: scopeLabel,
  };
}

export function mapOrganizationDtoToViewModel(
  dto: OrganizationDto,
  apiBaseUrl = '',
): Organisation {
  const currencyCode = dto.currency?.trim() || 'INR';
  const locationParts = [dto.city, dto.state, dto.country]
    .map((p) => p?.trim())
    .filter(Boolean);

  return {
    id: dto.id,
    name: dto.name?.trim() || 'Unnamed Organisation',
    shortName: dto.shortName?.trim() || dto.name?.trim() || 'Organisation',
    style: dto.martialArtStyle?.trim() || 'Shotokan Karate',
    foundedYear: dto.dateOfEstablishment?.trim() || '—',
    headquarters:
      dto.address?.trim() || locationParts.join(', ') || 'Not specified',
    currencySymbol: getCurrencySymbol(currencyCode),
    currencyCode,
    logoUrl: resolveApiMediaUrl(apiBaseUrl, dto.logoUrl),
    contactEmail: dto.contactEmail?.trim() || '',
    contactPhone: dto.contactPhone?.trim() || '',
    topSenseiName: dto.topSenseiName?.trim() || '',
    website: dto.website?.trim() || '',
    affiliation: dto.affiliation?.trim() || '',
    rawProfile: {
      name: dto.name ?? '',
      shortName: dto.shortName ?? '',
      martialArtStyle: dto.martialArtStyle ?? '',
      country: dto.country ?? '',
      language: dto.language ?? '',
      contactEmail: dto.contactEmail ?? '',
      contactPhone: dto.contactPhone ?? '',
      topSenseiName: dto.topSenseiName ?? '',
      address: dto.address ?? '',
      city: dto.city ?? '',
      state: dto.state ?? '',
      website: dto.website ?? '',
      description: dto.description ?? '',
      dateOfEstablishment: dto.dateOfEstablishment ?? '',
      affiliation: dto.affiliation ?? '',
      announcementGreeting: dto.announcementGreeting ?? '',
      announcementClosing: dto.announcementClosing ?? '',
      defaultUniform: dto.defaultUniform ?? '',
      defaultItemsToBring: dto.defaultItemsToBring ?? '',
      currency: currencyCode,
    },
  };
}

export function mapDojoDtoToViewModel(
  dto: DojoDto,
  apiBaseUrl = '',
  derived?: {
    studentCount?: number;
    todayAttended?: number;
    todayExpected?: number;
    paymentTotal?: number;
    scheduleCount?: number;
  },
): Dojo {
  const locationParts = [dto.locality, dto.city, dto.state]
    .map((p) => p?.trim())
    .filter(Boolean);
  const code = [dto.cityCode?.trim(), dto.shortName?.trim()]
    .filter(Boolean)
    .join('-');
  const statusLower = (dto.status ?? 'active').toLowerCase();
  const apiStatus = statusLower === 'inactive' ? 'inactive' : 'active';

  return {
    id: dto.id,
    code: code || dto.id.slice(0, 8),
    name: dto.name?.trim() || 'Unnamed Dojo',
    cityArea: locationParts.join(', ') || 'Location not set',
    address: dto.address?.trim() || '',
    leadInstructor:
      dto.assignedShihanUids && dto.assignedShihanUids.length > 0
        ? dto.assignedShihanUids.length === 1
          ? dto.assignedShihanUids[0].trim() || '1 assigned'
          : `${dto.assignedShihanUids[0].trim() || 'Assigned'} (+${dto.assignedShihanUids.length - 1})`
        : 'Unassigned',
    totalKaratekas: derived?.studentCount ?? 0,
    activeKaratekas: derived?.studentCount ?? 0,
    todayAttended: derived?.todayAttended ?? 0,
    todayExpected: derived?.todayExpected ?? 0,
    monthlyFeeCollected: derived?.paymentTotal ?? dto.monthlyFee ?? 0,
    monthlyFeeExpected: 0,
    classesToday: derived?.scheduleCount ?? 0,
    matAreas: 0,
    status: apiStatus === 'inactive' ? 'Inactive' : 'Operating',
    logoUrl: resolveApiMediaUrl(apiBaseUrl, dto.logoUrl),
    apiStatus,
    shortName: dto.shortName ?? '',
    locality: dto.locality ?? '',
    city: dto.city ?? '',
    cityCode: dto.cityCode ?? '',
    state: dto.state ?? '',
    country: dto.country ?? '',
    postalCode: dto.postalCode ?? '',
    contactNumber: dto.contactNumber ?? '',
    email: dto.email ?? '',
    openingDate: dto.openingDate ?? '',
    assignedShihanUids: Array.isArray(dto.assignedShihanUids)
      ? dto.assignedShihanUids
      : [],
    monthlyFee:
      typeof dto.monthlyFee === 'number' && Number.isFinite(dto.monthlyFee)
        ? dto.monthlyFee
        : undefined,
    quarterlyFee:
      typeof dto.quarterlyFee === 'number' && Number.isFinite(dto.quarterlyFee)
        ? dto.quarterlyFee
        : undefined,
    halfYearlyFee:
      typeof dto.halfYearlyFee === 'number' && Number.isFinite(dto.halfYearlyFee)
        ? dto.halfYearlyFee
        : undefined,
    annuallyFee:
      typeof dto.annuallyFee === 'number' && Number.isFinite(dto.annuallyFee)
        ? dto.annuallyFee
        : undefined,
  };
}

export function mapStudentDtoToViewModel(
  dto: StudentDto,
  dojoNameById: Record<string, string>,
  apiBaseUrl = '',
): StudentRecord {
  const dojoId = dto.dojoId ?? dto.managingDojoId ?? '';
  const rawBelt = dto.currentBelt?.trim() || 'White Belt';
  const statusText = dto.status?.trim() || 'active';
  const apiStatus =
    statusText.toLowerCase() === 'inactive' ? 'inactive' : 'active';
  const normalizedAge =
    typeof dto.age === 'number' && Number.isFinite(dto.age)
      ? Math.trunc(dto.age)
      : undefined;

  return {
    id: dto.id,
    memberId: dto.rollNumber?.trim() || dto.id,
    rollNumber: dto.rollNumber?.trim() || undefined,
    name: dto.fullName?.trim() || 'Unnamed Student',
    dojoId,
    dojoName: dojoNameById[dojoId] ?? (dojoId || 'Unassigned Dojo'),
    beltColor: inferBeltBarColor(rawBelt),
    // Preserve raw belt string from Android record verbatim
    rankLabel: rawBelt,
    attendanceRate30d: null,
    feeStatus: dto.feePlan?.trim() || statusText,
    lastSession: dto.admissionDate?.trim()
      ? formatDateStringDDMMMYYYY(dto.admissionDate)
      : formatFirestoreTimestamp(dto.updatedAt),
    status: statusText,
    apiStatus,
    photoUrl: resolveApiMediaUrl(apiBaseUrl, dto.photoUrl),
    feePlan: dto.feePlan ?? '',
    batchClass: dto.batchClass ?? '',
    email: dto.email ?? '',
    studentMobile: dto.studentMobile ?? '',
    parentGuardianMobile: dto.parentGuardianMobile ?? '',
    dateOfBirth: dto.dateOfBirth ?? '',
    admissionDate: dto.admissionDate ?? '',
    leavingDate: dto.leavingDate ?? '',
    leavingReason: dto.leavingReason ?? '',
    managingDojoId: dto.managingDojoId,
    rawProfile: {
      dojoId,
      fullName: dto.fullName ?? '',
      currentBelt: dto.currentBelt ?? '',
      gender: dto.gender ?? '',
      dateOfBirth: dto.dateOfBirth ?? '',
      age: normalizedAge,
      fatherName: dto.fatherName ?? '',
      motherName: dto.motherName ?? '',
      parentGuardianName: dto.parentGuardianName ?? '',
      parentGuardianMobile: dto.parentGuardianMobile ?? '',
      studentMobile: dto.studentMobile ?? '',
      email: dto.email ?? '',
      address: dto.address ?? '',
      locality: dto.locality ?? '',
      city: dto.city ?? '',
      state: dto.state ?? '',
      country: dto.country ?? '',
      postalCode: dto.postalCode ?? '',
      admissionDate: dto.admissionDate ?? '',
      trainingType: dto.trainingType ?? '',
      trainingMode: dto.trainingMode ?? '',
      batchClass: dto.batchClass ?? '',
      trainingAddress: dto.trainingAddress ?? '',
      trainingLocation: dto.trainingLocation ?? '',
      onlineMeetingInfo: dto.onlineMeetingInfo ?? '',
      studentDesignation: dto.studentDesignation ?? '',
      emergencyContact: dto.emergencyContact ?? '',
      notes: dto.notes ?? '',
      feePlan: dto.feePlan ?? '',
      status: apiStatus,
      leavingDate: dto.leavingDate ?? '',
      leavingReason: dto.leavingReason ?? '',
    },
  };
}

export function mapInstructorDtoToViewModel(
  dto: InstructorAccountDto,
  dojoNameById: Record<string, string>,
): InstructorRecord {
  const primaryDojoId = dto.assignedDojoIds?.[0] ?? '';
  const assignedNames = (dto.assignedDojoIds ?? [])
    .map((id) => dojoNameById[id] ?? id)
    .filter(Boolean);

  return {
    id: dto.id,
    name: dto.fullName?.trim() || dto.email?.trim() || 'Unnamed Instructor',
    rank: dto.role?.trim() || 'sensei',
    designation: dto.email?.trim() || 'Instructor Account',
    primaryDojoId,
    primaryDojoName:
      assignedNames.length > 0 ? assignedNames.join(', ') : 'No dojo assigned',
    weeklyClasses: null,
    activeStudents: null,
    certificationStatus: dto.status?.trim() || 'invited',
  };
}

function resolveScheduleDayBucket(
  daysOfWeek?: string[],
): 'Today' | 'Tomorrow' | 'Scheduled' {
  if (!daysOfWeek || daysOfWeek.length === 0) {
    return 'Scheduled';
  }
  const now = new Date();
  const todayIdx = now.getDay();
  const tomorrowIdx = (todayIdx + 1) % 7;
  const todayShort = SHORT_DAYS[todayIdx].toLowerCase();
  const tomorrowShort = SHORT_DAYS[tomorrowIdx].toLowerCase();

  const normalizedDays = daysOfWeek.map((d) => d.trim().toLowerCase());
  if (normalizedDays.some((d) => d.startsWith(todayShort) || d === 'daily' || d === 'everyday')) {
    return 'Today';
  }
  if (normalizedDays.some((d) => d.startsWith(tomorrowShort))) {
    return 'Tomorrow';
  }
  return 'Scheduled';
}

export function mapScheduleDtoToViewModel(
  dto: ClassScheduleDto,
  dojoNameById: Record<string, string>,
): ClassSession {
  const dojoId = dto.dojoId ?? '';
  const daysSummary =
    dto.daysOfWeek && dto.daysOfWeek.length > 0
      ? dto.daysOfWeek.join(', ')
      : dto.recurrenceType?.trim() || 'Schedule';

  return {
    id: dto.id,
    dojoId,
    dojoName: dojoNameById[dojoId] ?? (dojoId || 'Dojo'),
    dayBucket: resolveScheduleDayBucket(dto.daysOfWeek),
    startTime: dto.startTime?.trim() || '--:--',
    endTime: dto.endTime?.trim() || '--:--',
    title: dto.title?.trim() || 'Regular Karate Training',
    discipline: dto.description?.trim() || daysSummary,
    instructorName: dto.instructorName?.trim() || 'Assigned Instructor',
    beltRange: dto.uniform?.trim() || daysSummary,
    enrolled: 0,
    capacity: 0,
    status: 'Scheduled',
    rawSchedule: dto,
  };
}

export function mapAttendanceSessionsToDailyPoints(
  sessions: AttendanceSessionDto[],
): AttendanceDailyPoint[] {
  const byDate = new Map<string, AttendanceDailyPoint>();
  const todayIso = formatIsoDateLocal(new Date());

  for (const session of sessions) {
    const dateKey = session.date?.trim() || formatFirestoreTimestamp(session.createdAt);
    const presentCount = session.presentStudentIds?.length ?? 0;
    const absentCount = session.absentStudentIds?.length ?? 0;
    const unmarkedCount = session.unmarkedStudentIds?.length ?? 0;
    const totalStudents =
      typeof session.totalStudents === 'number' && session.totalStudents > 0
        ? session.totalStudents
        : presentCount + absentCount + unmarkedCount;

    const strictParsed = parseStrictCalendarDate(dateKey);
    const parsed = strictParsed ?? new Date(dateKey);
    const isValidDate = !Number.isNaN(parsed.getTime());
    const normalizedIso = isValidDate ? formatIsoDateLocal(parsed) : dateKey;

    const existing = byDate.get(normalizedIso);
    const dojoId = session.dojoId ?? 'unknown';

    if (existing) {
      existing.attended += presentCount;
      existing.scheduled += totalStudents;
      const branch = existing.byDojo[dojoId] ?? { attended: 0, scheduled: 0 };
      branch.attended += presentCount;
      branch.scheduled += totalStudents;
      existing.byDojo[dojoId] = branch;
    } else {
      const label = isValidDate ? formatDateDDMMMYYYY(parsed) : dateKey;
      const shortDay = isValidDate ? SHORT_DAYS[parsed.getDay()] ?? '' : '';

      byDate.set(normalizedIso, {
        dateIso: normalizedIso,
        label,
        shortDay,
        attended: presentCount,
        scheduled: totalStudents,
        isToday: normalizedIso === todayIso,
        byDojo: {
          [dojoId]: { attended: presentCount, scheduled: totalStudents },
        },
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) =>
    a.dateIso.localeCompare(b.dateIso),
  );
}

export function mapPaymentDtoToViewModel(
  dto: PaymentDto,
  dojoNameById: Record<string, string>,
): FeeLedgerItem {
  const dojoId = dto.dojoId ?? '';
  const planParts = [dto.feePeriod?.trim(), dto.paymentMethod?.trim()].filter(Boolean);

  return {
    id: dto.id,
    invoiceNo: dto.receiptNumber?.trim() || dto.id,
    studentName: dto.studentName?.trim() || dto.studentId || 'Student',
    dojoId,
    dojoName: dojoNameById[dojoId] ?? (dojoId || 'Dojo'),
    planName: planParts.join(' · ') || 'Payment',
    amount: typeof dto.amount === 'number' ? dto.amount : 0,
    currencySymbol: getCurrencySymbol(dto.currency),
    dueDate: dto.paymentDate?.trim()
      ? formatDateStringDDMMMYYYY(dto.paymentDate)
      : formatFirestoreTimestamp(dto.createdAt),
    status: 'Settled',
  };
}

export function mapBeltPromotionDtoToViewModel(
  dto: BeltPromotionDto,
  dojoNameById: Record<string, string>,
): GradingOrTournamentEvent {
  const dojoId = dto.dojoId ?? 'all';
  const dateParts = parseDisplayDateParts(dto.promotionDate);
  const beltProgression = [dto.previousBelt?.trim(), dto.newBelt?.trim()]
    .filter(Boolean)
    .join(' → ');

  return {
    id: dto.id,
    kind: 'Grading',
    title: dto.studentName?.trim()
      ? `${dto.studentName.trim()}${beltProgression ? ` — ${beltProgression}` : ''}`
      : beltProgression || 'Belt Promotion',
    dateLabel: dateParts.dateLabel,
    monthShort: dateParts.monthShort,
    dayNumber: dateParts.dayNumber,
    dojoId,
    venue: dojoNameById[dojoId] ?? (dojoId === 'all' ? 'Organisation-wide' : dojoId),
    participantsCount: 1,
    participantsLabel: beltProgression || 'Belt Promotion',
    chiefExaminerOrHost: dto.examinerName?.trim()
      ? `Examiner: ${dto.examinerName.trim()}`
      : 'Examiner not recorded',
    statusLabel: dto.certificateNumber?.trim()
      ? `Cert. ${dto.certificateNumber.trim()}`
      : 'Recorded promotion',
    highlightNote: dto.comments?.trim() || 'Kyu / Dan Belt Promotion',
  };
}

export function mapTournamentDtoToViewModel(
  dto: TournamentDto,
  dojoNameById: Record<string, string>,
  apiBaseUrl = '',
): GradingOrTournamentEvent {
  const dojoId = dto.dojoId?.trim() ? dto.dojoId.trim() : 'all';
  const dateParts = parseDisplayDateParts(dto.date);
  const venueLabel =
    dto.venue?.trim() ||
    (dojoId === 'all'
      ? 'Organisation-wide'
      : dojoNameById[dojoId] ?? dojoId);

  return {
    id: dto.id,
    kind: 'Tournament',
    title: dto.name?.trim() || 'Tournament',
    dateLabel: dateParts.dateLabel,
    monthShort: dateParts.monthShort,
    dayNumber: dateParts.dayNumber,
    dojoId,
    venue: venueLabel,
    participantsCount: 0,
    participantsLabel: dto.organizer?.trim() || 'Federation Tournament',
    chiefExaminerOrHost: dto.organizer?.trim()
      ? `Organizer: ${dto.organizer.trim()}`
      : 'Organizer not set',
    statusLabel: dto.status?.trim() || 'upcoming',
    highlightNote: dto.registrationDeadline?.trim()
      ? `Registration deadline: ${dto.registrationDeadline.trim()}`
      : dto.description?.trim() || 'Tournament',
    posterUrl: resolveApiMediaUrl(apiBaseUrl, dto.posterUrl),
    rawTournament: dto,
  };
}

export function mapAnnouncementDtoToViewModel(
  dto: AnnouncementDto,
  dojoNameById: Record<string, string>,
): AnnouncementRecord {
  const dojoId = dto.dojoId?.trim() ? dto.dojoId.trim() : 'all';

  return {
    id: dto.id,
    title: dto.title?.trim() || 'Announcement',
    audience: dto.targetAudience?.trim() || 'Parents & Students',
    dojoId,
    dojoName:
      dojoId === 'all'
        ? 'All Federation Dojos'
        : dojoNameById[dojoId] ?? dojoId,
    publishedBy: dto.publishedBy?.trim() || 'Administrator',
    publishedDate: formatFirestoreTimestamp(dto.createdAt),
    readRate: dto.message?.trim() ? dto.message.trim().slice(0, 64) : '—',
    message: dto.message,
  };
}

const GROWTH_MONTH_LABELS = [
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

function parseDateToYearMonth(raw?: string | { seconds?: number; _seconds?: number } | null): { year: number; month: number } | null {
  if (!raw) return null;
  if (typeof raw === 'object') {
    const secs = typeof raw.seconds === 'number' ? raw.seconds : raw._seconds;
    if (typeof secs === 'number' && Number.isFinite(secs)) {
      const d = new Date(secs * 1000);
      if (!Number.isNaN(d.getTime())) {
        return { year: d.getFullYear(), month: d.getMonth() };
      }
    }
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // DD-MM-YYYY or DD/MM/YYYY
  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const m = Number(dmy[2]) - 1;
    const y = Number(dmy[3]);
    if (m >= 0 && m <= 11 && y >= 1980 && y <= 2100) {
      return { year: y, month: m };
    }
  }

  // YYYY-MM-DD
  const ymd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]) - 1;
    if (m >= 0 && m <= 11 && y >= 1980 && y <= 2100) {
      return { year: y, month: m };
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return { year: parsed.getFullYear(), month: parsed.getMonth() };
  }
  return null;
}

export function mapDashboardDtosToSnapshot(params: {
  selectedDojoId: string;
  selectedDojoName: string;
  dashboard: DashboardResponse;
  dojos: DojoDto[];
  students?: StudentDto[];
  schedules: ClassScheduleDto[];
  attendanceSessions: AttendanceSessionDto[];
  payments: PaymentDto[];
  gradings: BeltPromotionDto[];
  tournaments: TournamentDto[];
  apiBaseUrl?: string;
}): DashboardSnapshot {
  const {
    selectedDojoId,
    selectedDojoName,
    dashboard,
    dojos,
    students = [],
    schedules,
    attendanceSessions,
    payments,
    gradings,
    tournaments,
    apiBaseUrl = '',
  } = params;

  const dojoNameById: Record<string, string> = {};
  for (const d of dojos) {
    dojoNameById[d.id] = d.name?.trim() || d.id;
  }

  const counts = dashboard.item.counts;
  const scopedDojos =
    selectedDojoId === 'all'
      ? dojos
      : dojos.filter((d) => d.id === selectedDojoId);
  const activeDojosCount = scopedDojos.filter(
    (d) => (d.status ?? 'active').toLowerCase() === 'active',
  ).length;
  const totalDojosCount =
    selectedDojoId === 'all' ? counts.dojos : scopedDojos.length;

  const attendanceSeries = mapAttendanceSessionsToDailyPoints(attendanceSessions);
  const latestAttendance = attendanceSeries[attendanceSeries.length - 1];
  const todayAttended = latestAttendance?.attended ?? 0;
  const todayExpected = latestAttendance?.scheduled ?? 0;
  const todayAttendanceRate =
    todayExpected > 0
      ? Math.round((todayAttended / todayExpected) * 1000) / 10
      : 0;

  // Genuine student enrollment trend grouped by admissionDate / createdAt month
  const monthBuckets = new Map<string, { year: number; month: number; count: number }>();
  const beltCounts = new Map<string, number>();

  for (const stu of students) {
    const beltLabel = stu.currentBelt?.trim() || 'Unassigned';
    beltCounts.set(beltLabel, (beltCounts.get(beltLabel) ?? 0) + 1);

    const ym =
      parseDateToYearMonth(stu.admissionDate) ??
      parseDateToYearMonth(stu.createdAt as string | { seconds?: number; _seconds?: number } | null);
    if (ym) {
      const key = `${ym.year}-${String(ym.month + 1).padStart(2, '0')}`;
      const existing = monthBuckets.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        monthBuckets.set(key, { year: ym.year, month: ym.month, count: 1 });
      }
    }
  }

  const sortedMonths = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6);

  let runningTotal = 0;
  const studentGrowthSeries = sortedMonths.map(([monthKey, entry]) => {
    runningTotal += entry.count;
    return {
      monthKey,
      label: `${GROWTH_MONTH_LABELS[entry.month]} '${String(entry.year).slice(-2)}`,
      newEnrollments: entry.count,
      cumulativeStudents: runningTotal,
    };
  });

  const beltDistribution = Array.from(beltCounts.entries())
    .map(([belt, count]) => ({ belt, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);

  // Genuine payment summary from returned payments page
  let paymentTotalFromPage = 0;
  let settledCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;
  const feeByDojoMap = new Map<
    string,
    { dojoId: string; dojoName: string; collected: number; expected: number; receiptCount: number }
  >();

  for (const p of payments) {
    const amount = typeof p.amount === 'number' && Number.isFinite(p.amount) ? p.amount : 0;
    paymentTotalFromPage += amount;
    const statusVal = (p as { status?: unknown }).status;
    const st = (typeof statusVal === 'string' ? statusVal : 'paid').toLowerCase();
    if (st.includes('overdue') || st.includes('failed')) {
      overdueCount += 1;
    } else if (st.includes('pending') || st.includes('unpaid') || st.includes('due')) {
      pendingCount += 1;
    } else {
      settledCount += 1;
    }

    const dId = p.dojoId ?? 'unassigned';
    const dName = dojoNameById[dId] ?? 'Dojo';
    const curr = feeByDojoMap.get(dId) ?? {
      dojoId: dId,
      dojoName: dName,
      collected: 0,
      expected: 0,
      receiptCount: 0,
    };
    curr.collected += amount;
    curr.receiptCount += 1;
    feeByDojoMap.set(dId, curr);
  }

  const billingCycleLabel = `${counts.payments} recorded payments`;
  const feeSummary = {
    collected: paymentTotalFromPage,
    expected: 0,
    collectionRate: 0,
    settledCount,
    pendingCount,
    overdueCount,
    totalReceipts: payments.length,
    billingCycleLabel,
    byDojo: Array.from(feeByDojoMap.values()).sort((a, b) => b.collected - a.collected),
  };

  const upcomingClasses = schedules.map((s) =>
    mapScheduleDtoToViewModel(s, dojoNameById),
  );

  const upcomingEvents: GradingOrTournamentEvent[] = [
    ...gradings.map((g) => mapBeltPromotionDtoToViewModel(g, dojoNameById)),
    ...tournaments.map((t) =>
      mapTournamentDtoToViewModel(t, dojoNameById, apiBaseUrl),
    ),
  ];

  // Build chronological activity feed strictly from returned records
  const recentActivities: ActivityItem[] = [
    ...gradings.slice(0, 3).map((g) => ({
      id: `grading_${g.id}`,
      dojoId: g.dojoId ?? '',
      dojoName: dojoNameById[g.dojoId ?? ''] ?? 'Dojo',
      category: 'Grading' as const,
      summary: `${g.studentName?.trim() || 'Student'} promoted to ${g.newBelt?.trim() || 'new belt'}`,
      detail: g.comments?.trim() || `Previous belt: ${g.previousBelt?.trim() || '—'}`,
      actor: g.examinerName?.trim() || 'Examiner',
      timestampLabel: g.promotionDate?.trim()
        ? formatDateStringDDMMMYYYY(g.promotionDate)
        : formatFirestoreTimestamp(g.createdAt),
    })),
    ...payments.slice(0, 3).map((p) => ({
      id: `payment_${p.id}`,
      dojoId: p.dojoId ?? '',
      dojoName: dojoNameById[p.dojoId ?? ''] ?? 'Dojo',
      category: 'Fees' as const,
      summary: `Payment recorded for ${p.studentName?.trim() || 'Student'}`,
      detail: `${formatCurrencyAmount(p.amount ?? 0, getCurrencySymbol(p.currency))} · ${p.paymentMethod?.trim() || 'Payment'} (${p.feePeriod?.trim() || 'Fee'})`,
      actor: p.recordedByUid?.trim() || 'Admin',
      timestampLabel: p.paymentDate?.trim()
        ? formatDateStringDDMMMYYYY(p.paymentDate)
        : formatFirestoreTimestamp(p.createdAt),
    })),
    ...attendanceSessions.slice(0, 3).map((a) => ({
      id: `attendance_${a.id}`,
      dojoId: a.dojoId ?? '',
      dojoName: dojoNameById[a.dojoId ?? ''] ?? 'Dojo',
      category: 'Attendance' as const,
      summary: a.title?.trim() || 'Attendance Session',
      detail: `${a.presentStudentIds?.length ?? 0} present of ${a.totalStudents ?? 0} total students`,
      actor: a.instructorName?.trim() || 'Instructor',
      timestampLabel: a.date?.trim()
        ? formatDateStringDDMMMYYYY(a.date)
        : formatFirestoreTimestamp(a.createdAt),
    })),
  ];

  // Genuine attendance summary across returned sessions (API does not track late arrivals)
  let totalPresent = 0;
  let totalAbsent = 0;
  let totalCapacity = 0;
  for (const session of attendanceSessions) {
    const present = session.presentStudentIds?.length ?? 0;
    const explicitAbsent = session.absentStudentIds?.length ?? 0;
    const total =
      typeof session.totalStudents === 'number' && session.totalStudents > 0
        ? session.totalStudents
        : present + explicitAbsent;
    totalPresent += present;
    totalAbsent += explicitAbsent > 0 ? explicitAbsent : Math.max(0, total - present);
    totalCapacity += total;
  }
  const attendanceSummary = {
    ratePercent:
      totalCapacity > 0
        ? Math.round((totalPresent / totalCapacity) * 100)
        : 0,
    presentCount: totalPresent,
    lateCount: null as number | null,
    absentCount: totalAbsent,
    totalRecords: totalCapacity,
  };

  return {
    selectedDojoId,
    selectedDojoName,
    metrics: {
      totalKaratekas: counts.students,
      karatekasDeltaLabel: `${counts.instructors} instructors`,
      activeKaratekaRate: 0,
      totalInstructors: counts.instructors,
      gradingCount: counts.grading,
      activeDojos: activeDojosCount,
      totalDojos: totalDojosCount,
      totalMatAreas: 0,
      todayAttended,
      todayExpected,
      todayAttendanceRate,
      classesToday: schedules.length,
      feeCollected: paymentTotalFromPage,
      feeExpected: 0,
      feeCollectionRate: 0,
      billingCycleLabel,
      apiCounts: counts,
      generatedAt: dashboard.item.generatedAt,
    },
    attendanceSeries,
    attendanceSummary,
    studentGrowthSeries,
    beltDistribution,
    feeSummary,
    upcomingClasses,
    upcomingEvents,
    recentActivities,
  };
}
