import type {
  Currency,
  FeePeriod,
  PaymentMethod,
  StudentStatus,
  UpdateStudentRequest,
} from '../types/api';
import type { StudentRecord } from '../types/viewModels';
import { parseStrictCalendarDate } from './formatters';

/**
 * Shared client-side form constants & validation helpers for DojoFLOW Web.
 * Aligned strictly with `ANDROID_FORM_SPECIFICATION.md` so Web forms mirror
 * Android labels, choices, defaults, validation rules, and stored formats.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 200;
const MAX_URL_LENGTH = 300;

/**
 * Backend `functions/src/api/schema.ts` maximum character limits
 * (from DOJOFLOW_WEB_INTEGRATION_REFERENCE.md Section 3).
 */
export const BACKEND_MAX_LENGTHS = {
  organisationDescription: 500,
  tournamentTitle: 150,
  tournamentDescription: 500,
  noticeTitle: 150,
  noticeMessage: 5000,
  scheduleTitle: 150,
  entriesJson: 5000,
} as const;

/**
 * Currencies explicitly supported by the backend Management API `Currency` type
 * (`DOJOFLOW_WEB_INTEGRATION_REFERENCE.md` Section 3). AUD is not in this list.
 */
export const BACKEND_SUPPORTED_CURRENCIES: readonly Currency[] = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'JPY',
];

export function isBackendSupportedCurrency(code: string): code is Currency {
  return (BACKEND_SUPPORTED_CURRENCIES as readonly string[]).includes(
    code.trim().toUpperCase(),
  );
}

export function validateMaxLength(
  raw: string,
  maxLength: number,
  fieldLabel: string,
): string | null {
  const trimmed = raw.trim();
  if (trimmed.length > maxLength) {
    return `${fieldLabel} must be ${maxLength} characters or fewer (currently ${trimmed.length}).`;
  }
  return null;
}

export function validateEntriesJsonMaxLength(entriesJson: string): string | null {
  if (entriesJson.length > BACKEND_MAX_LENGTHS.entriesJson) {
    return `Weekly schedule data is too large (${entriesJson.length} of ${BACKEND_MAX_LENGTHS.entriesJson} maximum characters). Reduce the number of sessions or shorten activity titles before saving.`;
  }
  return null;
}

export function validateOrganisationCurrencyChange(
  nextCurrency: string,
  baselineCurrency: string,
): string | null {
  const next = nextCurrency.trim();
  const baseline = baselineCurrency.trim();
  if (!next || next === baseline) return null;
  if (!isBackendSupportedCurrency(next)) {
    return `Currency "${next}" is not supported by the current Management API (supported: ${BACKEND_SUPPORTED_CURRENCIES.join(', ')}). Backend schema support is pending.`;
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Android Exact Choice Lists (from ANDROID_FORM_SPECIFICATION.md)            */
/* -------------------------------------------------------------------------- */

/** EditOrganisationDialog (Section 1.2) — 7 chips, includes AUD & GBP before EUR */
export const ORG_EDIT_CURRENCIES: readonly { code: string; label: string }[] = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'AED', label: 'AED' },
  { code: 'SGD', label: 'SGD (S$)' },
  { code: 'AUD', label: 'AUD (A$)' },
];

/** SettingsScreen SupportedCurrencies (Section 9) — 7 radio choices, includes JPY, no AUD */
export const SETTINGS_SUPPORTED_CURRENCIES: readonly {
  code: Currency;
  label: string;
}[] = [
  { code: 'INR', label: 'INR (₹) — Indian Rupee' },
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'AED', label: 'AED — UAE Dirham' },
  { code: 'SGD', label: 'SGD (S$) — Singapore Dollar' },
  { code: 'JPY', label: 'JPY (¥) — Japanese Yen' },
];

/** SettingsScreen AppLanguage (Section 9) — 7 radio choices */
export const ANDROID_APP_LANGUAGES: readonly string[] = [
  'English',
  'Tamil',
  'Hindi',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Marathi',
];

/** SettingsScreen WhatsApp Template Settings (Section 1.3) — exact local fallbacks */
export const WHATSAPP_TEMPLATE_FALLBACKS = {
  affiliation: 'Member of World JKA Karate Association (WJKA)',
  announcementGreeting: 'Dear parents & students,',
  defaultUniform: 'Full Gi with respective belts',
  defaultItemsToBring: 'Water bottle, Karate diary',
  announcementClosing: 'Thank you,',
} as const;

/** StudentsScreen.StitchStudentRegistrationDialog (Section 3.1) — exact Gender chips */
export const ANDROID_STUDENT_GENDERS = ['Male', 'Female', 'Other'] as const;

/** StudentsScreen.StitchStudentRegistrationDialog (Section 3.1) — exact Belt chips */
export const ANDROID_STUDENT_BELT_CHIPS: readonly string[] = [
  'White (9th Kyu)',
  'Yellow (8th Kyu)',
  'Orange',
  'Green',
  'Blue',
  'Purple',
  'Brown',
  'Black',
];

/** Backward-compatible alias */
export const STANDARD_KARATE_BELTS = ANDROID_STUDENT_BELT_CHIPS;

/** StudentsScreen.StitchStudentRegistrationDialog (Section 3.1) — exact Training Mode chips */
export const ANDROID_TRAINING_MODES: readonly {
  value: 'DOJO' | 'PRIVATE' | 'ONLINE';
  label: string;
}[] = [
  { value: 'DOJO', label: 'Dojo Regular' },
  { value: 'PRIVATE', label: 'Private 1-on-1' },
  { value: 'ONLINE', label: 'Online' },
];

/** StudentsScreen.StitchStudentRegistrationDialog (Section 3.1) — exact Quick Tuition Plan chips */
export const ANDROID_QUICK_TUITION_PLANS: readonly string[] = [
  'Monthly',
  'Quarterly',
  'Annual',
];

/** API Payment FeePeriod options */
export const STANDARD_FEE_PLANS: readonly FeePeriod[] = [
  'Monthly',
  'Quarterly',
  'Half-yearly',
  'Annually',
];

/** FeesScreen.RecordPaymentDialog (Section 7.1) — exact Payment Method chips */
export const ANDROID_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'UPI',
  'Cash',
  'Bank Transfer',
  'Cheque',
  'Other',
];

/** WeeklySessionEditor (Section 5.3) — exact quick activity suggestions */
export const WEEKLY_SESSION_ACTIVITY_SUGGESTIONS: readonly string[] = [
  'Special Class',
  'Nunchakku & Kata',
  'Silambam',
  'Kata & Kumite',
  'Regular Karate',
];

/** SchedulesScreen (Section 5.1) — exact Weekday chips */
export const SCHEDULE_WEEKDAYS: readonly string[] = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

/* -------------------------------------------------------------------------- */
/* General Validators                                                         */
/* -------------------------------------------------------------------------- */

export function validateOptionalEmail(
  raw: string,
  fieldLabel = 'Email address',
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_EMAIL_LENGTH) {
    return `${fieldLabel} must be ${MAX_EMAIL_LENGTH} characters or fewer.`;
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return `${fieldLabel} must be a valid email address (for example, admin@dojo.org).`;
  }
  return null;
}

/**
 * Matches Android `EditOrganisationDialog` website validation (Section 1.2):
 * if nonblank, must start with `http://` or `https://`, or contain a dot.
 */
export function validateOptionalAndroidWebsite(
  raw: string,
  fieldLabel = 'Website',
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_URL_LENGTH) {
    return `${fieldLabel} must be ${MAX_URL_LENGTH} characters or fewer.`;
  }
  if (/\s/.test(trimmed)) {
    return `${fieldLabel} must not contain spaces.`;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    trimmed.includes('.')
  ) {
    return null;
  }
  return `${fieldLabel} must start with http:// or https://, or contain a domain dot (for example, https://youracademy.org).`;
}

export function validateOptionalHttpUrl(
  raw: string,
  fieldLabel = 'Website URL',
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_URL_LENGTH) {
    return `${fieldLabel} must be ${MAX_URL_LENGTH} characters or fewer.`;
  }
  if (/\s/.test(trimmed)) {
    return `${fieldLabel} must not contain spaces.`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return `${fieldLabel} must be a valid URL starting with https:// or http://.`;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return `${fieldLabel} must start with https:// or http://.`;
  }

  const host = parsed.hostname;
  if (!host || (!host.includes('.') && host !== 'localhost')) {
    return `${fieldLabel} must include a valid domain name (for example, https://dojoflow.in).`;
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/* Dojo Fee Parsing Helpers                                                   */
/* -------------------------------------------------------------------------- */

export function parseDojoFeeInput(
  raw: string,
  label: string,
): { value?: number; isEmpty: boolean; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: undefined, isEmpty: true };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      isEmpty: false,
      error: `${label} must be a non-negative number.`,
    };
  }
  return { value: parsed, isEmpty: false };
}

/**
 * Matches Android `AddDojoDialog` fee parsing (Section 2.1):
 * Monthly defaults to 500, Quarterly defaults to 1400; blank or unparseable falls back to default on create.
 */
export function resolveAndroidDojoFeeOnCreate(
  raw: string,
  fallbackDefault: number,
): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallbackDefault;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return fallbackDefault;
  return parsed;
}

export function resolveCreateFeeTier(
  raw: string,
  label: string,
): { value?: number; error?: string } {
  const parsed = parseDojoFeeInput(raw, label);
  if (parsed.error) return { error: parsed.error };
  return { value: parsed.isEmpty ? 0 : parsed.value };
}

export function resolveEditFeeTier(
  raw: string,
  baseline: number | undefined,
  label: string,
): { changed: boolean; value?: number; error?: string } {
  const parsed = parseDojoFeeInput(raw, label);
  if (parsed.error) return { changed: false, error: parsed.error };

  if (parsed.isEmpty) {
    if (baseline !== undefined && baseline !== 0) {
      return { changed: true, value: 0 };
    }
    return { changed: false };
  }

  if (parsed.value !== baseline) {
    return { changed: true, value: parsed.value };
  }
  return { changed: false };
}

/* -------------------------------------------------------------------------- */
/* Date, Age & Time Helpers                                                   */
/* -------------------------------------------------------------------------- */

const PHONE_CHAR_PATTERN = /^[0-9+\-()\s]+$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function validateOptionalPhone(
  raw: string,
  fieldLabel = 'Phone number',
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 25) {
    return `${fieldLabel} must be 25 characters or fewer.`;
  }
  if (!PHONE_CHAR_PATTERN.test(trimmed)) {
    return `${fieldLabel} may contain only digits, spaces, +, -, and parentheses.`;
  }
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (digitCount < 7 || digitCount > 15) {
    return `${fieldLabel} must include between 7 and 15 digits.`;
  }
  return null;
}

export function isValidIsoDateString(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  return parseStrictCalendarDate(value) !== null;
}

export function isValidCalendarDateString(value: string): boolean {
  return parseStrictCalendarDate(value) !== null;
}

/**
 * Validates optional dates (`YYYY-MM-DD` or Android `DD-MM-YYYY`) while preserving
 * unmodified legacy date strings during Edit mode.
 */
export function validateOptionalIsoDate(
  raw: string,
  fieldLabel: string,
  baseline?: string,
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (baseline !== undefined && trimmed === baseline.trim()) {
    return null;
  }
  if (!isValidCalendarDateString(trimmed)) {
    return `${fieldLabel} must be a valid calendar date.`;
  }
  return null;
}

/**
 * Computes age in full years from either `DD-MM-YYYY` or `YYYY-MM-DD`.
 */
export function computeAgeFromDateOfBirth(
  dob: string,
  referenceDate: Date = new Date(),
): number | null {
  const parsed = parseStrictCalendarDate(dob);
  if (!parsed) return null;

  const year = parsed.getFullYear();
  const month = parsed.getMonth() + 1;
  const day = parsed.getDate();

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  let age = refYear - year;
  if (refMonth < month || (refMonth === month && refDay < day)) {
    age -= 1;
  }
  if (age < 0 || age > 120) return null;
  return age;
}

export function parseOptionalStudentAge(raw: string): {
  value?: number;
  isEmpty: boolean;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: undefined, isEmpty: true };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      isEmpty: false,
      error: 'Age must be a whole number between 0 and 120.',
    };
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 120) {
    return {
      isEmpty: false,
      error: 'Age must be a whole number between 0 and 120.',
    };
  }
  return { value: parsed, isEmpty: false };
}

export function resolveEditStudentAge(
  raw: string,
  baseline: number | undefined,
): { changed: boolean; value?: number; error?: string } {
  const parsed = parseOptionalStudentAge(raw);
  if (parsed.error) return { changed: false, error: parsed.error };
  if (parsed.isEmpty) {
    if (baseline !== undefined) {
      return {
        changed: false,
        error:
          'Age cannot be cleared once recorded; enter a whole number from 0 to 120.',
      };
    }
    return { changed: false };
  }
  if (parsed.value !== baseline) {
    return { changed: true, value: parsed.value };
  }
  return { changed: false };
}

/**
 * Parses `HH:MM` (24h) or `h:mm AM/PM` into minutes since midnight.
 */
export function parseTimeToMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const h24 = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (h24) {
    const hours = Number(h24[1]);
    const minutes = Number(h24[2]);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return hours * 60 + minutes;
    }
    return null;
  }

  const h12 = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(trimmed);
  if (h12) {
    let hours = Number(h12[1]);
    const minutes = Number(h12[2]);
    const period = h12[3].toLowerCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (period === 'pm' && hours !== 12) hours += 12;
    if (period === 'am' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  return null;
}

export function isEndTimeAfterStartTime(start: string, end: string): boolean {
  const startMin = parseTimeToMinutes(start);
  const endMin = parseTimeToMinutes(end);
  if (startMin === null || endMin === null) return false;
  return endMin > startMin;
}

/**
 * Maps a student's free-text `feePlan` (e.g. Android's `Annual`) to a valid API `FeePeriod`.
 */
export function mapStudentFeePlanToPaymentPeriod(feePlan?: string): FeePeriod {
  const normalized = (feePlan ?? '').trim().toLowerCase();
  if (normalized === 'quarterly') return 'Quarterly';
  if (normalized === 'half-yearly' || normalized === 'half yearly') {
    return 'Half-yearly';
  }
  if (normalized === 'annual' || normalized === 'annually') return 'Annually';
  return 'Monthly';
}

/* -------------------------------------------------------------------------- */
/* Student Form Parity Diff Builder (Section 3.1 — Exact 16-control Subset)   */
/* -------------------------------------------------------------------------- */

export const ANDROID_STUDENT_VISIBLE_STRING_KEYS = [
  'dojoId',
  'fullName',
  'dateOfBirth',
  'admissionDate',
  'gender',
  'currentBelt',
  'parentGuardianName',
  'parentGuardianMobile',
  'email',
  'trainingMode',
  'feePlan',
  'city',
] as const;

export type AndroidStudentVisibleStringKey =
  (typeof ANDROID_STUDENT_VISIBLE_STRING_KEYS)[number];

export type StudentFormValues = Record<AndroidStudentVisibleStringKey, string>;

/**
 * Computes a minimal diff-only PATCH payload strictly from Android's visible
 * `StitchStudentRegistrationDialog` fields.
 * Never includes server-managed `rollNumber` / `photoUrl`, never edits
 * `managingDojoId`, and never overwrites hidden/internal Android fields
 * (`address`, `locality`, `postalCode`, `notes`, `studentDesignation`, etc.).
 */
export function buildStudentPatchPayload(
  values: StudentFormValues,
  baselineValues: StudentFormValues,
  computedAge: number | null,
  baselineAge: number | undefined,
): {
  patch: UpdateStudentRequest;
  hasChanges: boolean;
} {
  const patch: UpdateStudentRequest = {};

  for (const key of ANDROID_STUDENT_VISIBLE_STRING_KEYS) {
    const nextVal = values[key].trim();
    const prevVal = baselineValues[key].trim();
    if (nextVal !== prevVal) {
      patch[key] = nextVal;
    }
  }

  // Update `age` automatically when DOB changed and resolves to a new valid integer
  if (
    patch.dateOfBirth !== undefined &&
    computedAge !== null &&
    computedAge !== baselineAge
  ) {
    patch.age = computedAge;
  }

  return {
    patch,
    hasChanges: Object.keys(patch).length > 0,
  };
}

/** Kept exported for status-only or external callers */
export type StudentStatusValue = StudentStatus;

function normalizeTextForDuplicateMatch(raw?: string): string {
  return (raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePhoneDigits(raw?: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Non-blocking duplicate advisory matcher for Student registration.
 * Strictly inspects currently loaded roster records only.
 */
export function findPotentialDuplicateStudents(
  candidate: {
    fullName: string;
    dojoId: string;
    dateOfBirth?: string;
    parentGuardianMobile?: string;
    studentMobile?: string;
  },
  loadedStudents: ReadonlyArray<StudentRecord>,
): StudentRecord[] {
  const nameKey = normalizeTextForDuplicateMatch(candidate.fullName);
  if (nameKey.length < 2) return [];

  const candidateDojoId = candidate.dojoId.trim();
  const candidateDobDate = parseStrictCalendarDate(candidate.dateOfBirth);
  const candidateDobKey = candidateDobDate
    ? `${candidateDobDate.getFullYear()}-${candidateDobDate.getMonth() + 1}-${candidateDobDate.getDate()}`
    : (candidate.dateOfBirth ?? '').trim();
  const candidatePhones = [
    normalizePhoneDigits(candidate.parentGuardianMobile),
    normalizePhoneDigits(candidate.studentMobile),
  ].filter((p) => p.length >= 7);

  return loadedStudents.filter((student) => {
    const studentName = normalizeTextForDuplicateMatch(
      student.rawProfile?.fullName ?? student.name,
    );
    if (studentName !== nameKey) return false;

    if (candidateDojoId && student.dojoId === candidateDojoId) {
      return true;
    }

    const rawStudentDob = (
      student.dateOfBirth ??
      student.rawProfile?.dateOfBirth ??
      ''
    ).trim();
    const studentDobDate = parseStrictCalendarDate(rawStudentDob);
    const studentDobKey = studentDobDate
      ? `${studentDobDate.getFullYear()}-${studentDobDate.getMonth() + 1}-${studentDobDate.getDate()}`
      : rawStudentDob;
    if (candidateDobKey && studentDobKey && candidateDobKey === studentDobKey) {
      return true;
    }

    if (candidatePhones.length > 0) {
      const studentPhones = [
        normalizePhoneDigits(
          student.parentGuardianMobile ??
            student.rawProfile?.parentGuardianMobile,
        ),
        normalizePhoneDigits(
          student.studentMobile ?? student.rawProfile?.studentMobile,
        ),
      ].filter((p) => p.length >= 7);
      if (candidatePhones.some((phone) => studentPhones.includes(phone))) {
        return true;
      }
    }

    return false;
  });
}
