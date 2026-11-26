import { AdminProfile } from '../types/viewModels';

/**
 * Shared Indian number, INR currency, DD MMM YYYY date, and admin identity formatters.
 * Used consistently across Dashboard, all 11 secondary modules, mappers, and demo services.
 */

const MONTHS_SHORT = [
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
] as const;

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const INDIAN_NUMBER_FORMATTER = new Intl.NumberFormat('en-IN');

export function formatIndianNumber(value: number): string {
  return INDIAN_NUMBER_FORMATTER.format(value);
}

export function formatCurrencyAmount(
  amount: number,
  currencySymbol = '₹',
): string {
  const formatted = INDIAN_NUMBER_FORMATTER.format(Math.abs(amount));
  const prefix = amount < 0 ? '-' : '';
  return `${prefix}${currencySymbol}${formatted}`;
}

export function addDays(base: Date, offsetDays: number): Date {
  const result = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  result.setDate(result.getDate() + offsetDays);
  return result;
}

export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date strictly as `DD MMM YYYY` (e.g. `05 Dec 2026`).
 */
export function formatDateDDMMMYYYY(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats a Date as `Weekday, DD MMM YYYY` (e.g. `Tuesday, 24 Nov 2026`).
 */
export function formatWeekdayDDMMMYYYY(date: Date): string {
  const weekday = WEEKDAYS_LONG[date.getDay()];
  return `${weekday}, ${formatDateDDMMMYYYY(date)}`;
}

/**
 * Formats a Date as `MMM YYYY` (e.g. `Nov 2026`) for dynamic billing cycles.
 */
export function formatMonthYear(date: Date): string {
  return `${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function getMonthShortUpper(date: Date): string {
  return MONTHS_SHORT[date.getMonth()].toUpperCase();
}

export function getDayPadded(date: Date): string {
  return String(date.getDate()).padStart(2, '0');
}

export function getShortWeekday(date: Date): string {
  return WEEKDAYS_SHORT[date.getDay()];
}

/**
 * Parses an ISO date or valid date string and returns `DD MMM YYYY`,
 * falling back to the raw string if unparseable (preserves raw backend strings).
 */
export function formatDateStringDDMMMYYYY(raw?: string | null): string {
  if (!raw || !raw.trim()) return '—';
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const parsed = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
    );
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateDDMMMYYYY(parsed);
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return formatDateDDMMMYYYY(parsed);
  }
  return trimmed;
}

/**
 * Produces a consistent administrative greeting label strictly matching the
 * authorised web roles (`Founder` or `Top Sensei`) without mixing martial arts titles.
 *
 * Examples:
 * - Founder + "Rajeshwar Subramanian" -> "Founder Rajeshwar Subramanian"
 * - Top Sensei + "Ananya Krishnan"    -> "Top Sensei Ananya Krishnan"
 * - Founder + "Founder" (API fallback)-> "Founder"
 */
export function formatAdminRoleHeading(admin: AdminProfile): string {
  const role = admin.role.trim();
  const name = admin.name.trim();
  if (!name || name.toLowerCase() === role.toLowerCase()) {
    return role;
  }
  if (name.toLowerCase().startsWith(`${role.toLowerCase()} `)) {
    return name;
  }
  return `${role} ${name}`;
}
