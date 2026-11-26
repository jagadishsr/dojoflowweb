import type {
  FeePeriod,
  StudentStatus,
  UpdateStudentRequest,
} from '../types/api';
import type { StudentRecord } from '../types/viewModels';

/**
 * Shared client-side form validation helpers for DojoFLOW Web administration forms.
 * Keeps error copy consistent and prevents invalid inputs from being sent to the API.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 200;
const MAX_URL_LENGTH = 300;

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

/**
 * Consistent empty/zero fee tier semantics for DojoFLOW Web + Android:
 *
 * - The HTTPS Management API and Android Firestore `Dojo` model store fee tiers
 *   as non-negative finite numbers and reject `null` (422 VALIDATION_ERROR).
 * - Empty input (`""`) represents intentionally cleared / no fee (`0`).
 * - In Create mode, clearing a prefilled default fee sends `0` explicitly so the
 *   backend does not re-apply server defaults (500/1400/2700/5000).
 * - In Edit mode:
 *     - Clearing an existing positive fee (e.g. `500` -> `""`) diffs to `0` and
 *       explicitly sends `0` in PATCH.
 *     - Leaving an already unset (`undefined`) or `0` fee empty does NOT mark
 *       the field dirty (omitted from PATCH).
 *     - Explicitly typing `"0"` on a previously unset (`undefined`) fee sends `0`.
 */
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

export function resolveCreateFeeTier(
  raw: string,
  label: string,
): { value?: number; error?: string } {
  const parsed = parseDojoFeeInput(raw, label);
  if (parsed.error) return { error: parsed.error };
  // Empty input intentionally sets fee tier to 0 so server defaults are not re-applied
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
    // Clearing an existing positive fee sets it explicitly to 0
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
/* Milestone 2: Student Validation, Diff Builder & Duplicate Advisory Helpers */
/* -------------------------------------------------------------------------- */

export const STANDARD_KARATE_BELTS: readonly string[] = [
  'White Belt',
  'Yellow Belt',
  'Orange Belt',
  'Green Belt',
  'Blue Belt',
  'Purple Belt',
  'Brown Belt',
  'Brown Belt (3rd Kyu)',
  'Brown Belt (2nd Kyu)',
  'Brown Belt (1st Kyu)',
  'Black Belt (1st Dan)',
  'Black Belt (2nd Dan)',
  'Black Belt (3rd Dan)',
];

export const STANDARD_FEE_PLANS: readonly FeePeriod[] = [
  'Monthly',
  'Quarterly',
  'Half-yearly',
  'Annually',
];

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
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates optional YYYY-MM-DD dates while preserving unmodified legacy
 * non-ISO Android date strings during Edit mode so admins are not blocked
 * from editing unrelated student fields.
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
  if (!isValidIsoDateString(trimmed)) {
    return `${fieldLabel} must be a valid date in YYYY-MM-DD format.`;
  }
  return null;
}

export function computeAgeFromDateOfBirth(
  dob: string,
  referenceDate: Date = new Date(),
): number | null {
  const trimmed = dob.trim();
  if (!isValidIsoDateString(trimmed)) return null;
  const [year, month, day] = trimmed.split('-').map(Number);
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

export const STUDENT_EDITABLE_STRING_KEYS = [
  'dojoId',
  'fullName',
  'currentBelt',
  'gender',
  'dateOfBirth',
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
  'leavingDate',
  'leavingReason',
] as const;

export type StudentEditableStringKey =
  (typeof STUDENT_EDITABLE_STRING_KEYS)[number];

export interface StudentFormValues
  extends Record<StudentEditableStringKey, string> {
  age: string;
  status: StudentStatus;
}

/**
 * Computes a minimal diff-only PATCH payload for Student Edit mode.
 * Never includes server-managed `rollNumber` / `photoUrl`, never edits
 * `managingDojoId`, and never overwrites unchanged Android fields.
 */
export function buildStudentPatchPayload(
  values: StudentFormValues,
  baselineValues: StudentFormValues,
  baselineAge: number | undefined,
): {
  patch: UpdateStudentRequest;
  hasChanges: boolean;
  ageError?: string;
} {
  const patch: UpdateStudentRequest = {};

  for (const key of STUDENT_EDITABLE_STRING_KEYS) {
    const nextVal = values[key].trim();
    const prevVal = baselineValues[key].trim();
    if (nextVal !== prevVal) {
      patch[key] = nextVal;
    }
  }

  if (values.status !== baselineValues.status) {
    patch.status = values.status;
  }

  const ageResolution = resolveEditStudentAge(values.age, baselineAge);
  if (ageResolution.changed && ageResolution.value !== undefined) {
    patch.age = ageResolution.value;
  }

  return {
    patch,
    hasChanges: Object.keys(patch).length > 0 || Boolean(ageResolution.error),
    ageError: ageResolution.error,
  };
}

function normalizeTextForDuplicateMatch(raw?: string): string {
  return (raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizePhoneDigits(raw?: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * Non-blocking duplicate advisory matcher for Student registration.
 * Strictly inspects currently loaded roster records only (backend does not
 * perform semantic duplicate detection).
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
  const candidateDob = (candidate.dateOfBirth ?? '').trim();
  const candidatePhones = [
    normalizePhoneDigits(candidate.parentGuardianMobile),
    normalizePhoneDigits(candidate.studentMobile),
  ].filter((p) => p.length >= 7);

  return loadedStudents.filter((student) => {
    const studentName = normalizeTextForDuplicateMatch(
      student.rawProfile?.fullName ?? student.name,
    );
    if (studentName !== nameKey) return false;

    // Match 1: Same full name in the same dojo
    if (candidateDojoId && student.dojoId === candidateDojoId) {
      return true;
    }

    // Match 2: Same full name with matching date of birth
    const studentDob = (student.dateOfBirth ?? student.rawProfile?.dateOfBirth ?? '').trim();
    if (candidateDob && studentDob && candidateDob === studentDob) {
      return true;
    }

    // Match 3: Same full name with matching mobile number
    if (candidatePhones.length > 0) {
      const studentPhones = [
        normalizePhoneDigits(
          student.parentGuardianMobile ?? student.rawProfile?.parentGuardianMobile,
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
