/**
 * Range selection helpers.
 *
 * Ranges are inclusive and always stored as Gregorian ISO dates, even when the
 * display calendar is Jalali or Hijri.
 */

import { addDaysISO, parseISODate } from './calendar';

/** Inclusive date range. */
export interface CalendarRange {
    start: string;
    end: string;
}

/** Normalize a pair of ISO dates into a range, ordering them if needed. */
export function normalizeRange(start: string, end: string): CalendarRange | null {
    if (!parseISODate(start) || !parseISODate(end)) return null;

    return start <= end ? { start, end } : { start: end, end: start };
}

/** Number of days covered by a range (inclusive). */
export function rangeLength(range: CalendarRange | null | undefined): number {
    if (!range) return 0;

    const start = parseISODate(range.start);
    const end = parseISODate(range.end);
    if (!start || !end) return 0;

    const millis = end.toDate('UTC').getTime() - start.toDate('UTC').getTime();
    return Math.round(millis / 86_400_000) + 1;
}

/**
 * Whether an ISO date falls inside a range (inclusive).
 *
 * Accepts a half-open pair of bounds so it can be used while the user is still
 * picking the second date.
 */
export function isWithinRange(
    iso: string,
    start: string | null | undefined,
    end: string | null | undefined,
): boolean {
    if (!iso || !start || !end) return false;

    const [from, to] = start <= end ? [start, end] : [end, start];
    return iso >= from && iso <= to;
}

/** Inclusive list of ISO dates between two bounds. */
export function rangeDates(start: string, end: string): string[] {
    const range = normalizeRange(start, end);
    if (!range) return [];

    const dates: string[] = [];
    let cursor = range.start;

    while (cursor <= range.end && dates.length < 3660) {
        dates.push(cursor);
        cursor = addDaysISO(cursor, 1);
    }

    return dates;
}
