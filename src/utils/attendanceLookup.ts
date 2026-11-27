import type { AttendanceSessionDto } from '../types/api';
import type { ClassSession, PaginatedResult } from '../types/viewModels';
import { dateStringToInputIso } from './formatters';

export interface CompletePaginationResult<T> {
  items: T[];
  complete: boolean;
  pagesFetched: number;
}

/**
 * Compares two DojoFLOW date strings (DD-MM-YYYY or YYYY-MM-DD) by calendar day.
 */
export function datesMatchCalendarDay(a?: string, b?: string): boolean {
  const isoA = dateStringToInputIso(a);
  const isoB = dateStringToInputIso(b);
  if (isoA && isoB) return isoA === isoB;
  return (a ?? '').trim() === (b ?? '').trim();
}

/**
 * Finds an existing attendance session matching `(dojoId, classId, date)`.
 */
export function findMatchingAttendanceSession(
  sessions: ReadonlyArray<AttendanceSessionDto>,
  dojoId: string,
  classId: string,
  attendanceDate: string,
): AttendanceSessionDto | null {
  const targetDojo = dojoId.trim();
  const targetClass = classId.trim();
  const targetDate = attendanceDate.trim();
  if (!targetDojo || !targetClass || !targetDate) return null;

  return (
    sessions.find(
      (s) =>
        (s.dojoId ?? '').trim() === targetDojo &&
        (s.classId ?? '').trim() === targetClass &&
        datesMatchCalendarDay(s.date, targetDate),
    ) ?? null
  );
}

/**
 * Exhaustively walks cursor-paginated pages (`limit: 100`) until `nextCursor === null`.
 *
 * Returns `complete: false` if a repeated cursor or safety page ceiling prevents
 * reaching the end of the collection so callers never silently assume completeness.
 */
export async function fetchAllCursorPages<T extends { id: string }>(
  fetchPage: (cursor: string | undefined, limit: number) => Promise<PaginatedResult<T>>,
  options?: {
    pageSize?: number;
    maxPages?: number;
    signal?: AbortSignal;
  },
): Promise<CompletePaginationResult<T>> {
  const pageSize = Math.min(Math.max(options?.pageSize ?? 100, 1), 100);
  const maxPages = Math.max(options?.maxPages ?? 500, 1);

  const collected: T[] = [];
  const seenIds = new Set<string>();
  const seenCursors = new Set<string>();
  let cursor: string | undefined = undefined;
  let pagesFetched = 0;

  for (let pageIndex = 0; pageIndex < maxPages; pageIndex += 1) {
    if (options?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const page = await fetchPage(cursor, pageSize);
    pagesFetched += 1;

    for (const item of page.items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        collected.push(item);
      }
    }

    const next = page.nextCursor?.trim() || '';
    if (!next) {
      return { items: collected, complete: true, pagesFetched };
    }
    if (seenCursors.has(next)) {
      // Defensive stop against a broken/repeating server cursor
      return { items: collected, complete: false, pagesFetched };
    }
    seenCursors.add(next);
    cursor = next;
  }

  return { items: collected, complete: false, pagesFetched };
}

export async function fetchAllAttendanceSessions(
  fetchPage: (
    cursor: string | undefined,
    limit: number,
  ) => Promise<PaginatedResult<AttendanceSessionDto>>,
  options?: { pageSize?: number; maxPages?: number; signal?: AbortSignal },
): Promise<CompletePaginationResult<AttendanceSessionDto>> {
  return fetchAllCursorPages(fetchPage, options);
}

export async function fetchAllSchedules(
  fetchPage: (
    cursor: string | undefined,
    limit: number,
  ) => Promise<PaginatedResult<ClassSession>>,
  options?: { pageSize?: number; maxPages?: number; signal?: AbortSignal },
): Promise<CompletePaginationResult<ClassSession>> {
  return fetchAllCursorPages(fetchPage, options);
}
