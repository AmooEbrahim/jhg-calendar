/**
 * Calendar arithmetic.
 *
 * Storage/transport is always a Gregorian ISO date (`YYYY-MM-DD`). Jalali and
 * Hijri are display-only projections of that date, so every helper here takes
 * and returns Gregorian ISO strings unless stated otherwise.
 *
 * Timezone notes:
 * - `YYYY-MM-DD` is a calendar date, not an instant. We never pass it to
 *   `new Date(string)`; `parseISODate()` builds the date from numeric parts.
 * - `CalendarDate#toDate('UTC')` is only used for weekday math and for the
 *   optional time-of-day formatters.
 */

import {
    CalendarDate,
    GregorianCalendar,
    IslamicUmalquraCalendar,
    PersianCalendar,
    today as todayInZone,
    toCalendar,
} from '@internationalized/date';

import { CALENDAR_TYPES, type CalendarType } from './constants';

/** Calendar-specific numeric parts of a Gregorian ISO date. */
export interface CalendarParts {
    year: number;
    month: number;
    day: number;
}

/** Inclusive ISO range. */
export interface DateRange {
    start: string;
    end: string;
}

/** Presets understood by `boundsForPreset()`. */
export type DatePreset = 'today' | 'week' | 'month' | 'year';

/** Options for `boundsForPreset()`. */
export interface BoundsForPresetOptions {
    calendar?: CalendarType;
    weekStart?: number;
    today?: string;
}

const GREGORIAN = new GregorianCalendar();
const CALENDARS: Record<
    CalendarType,
    GregorianCalendar | PersianCalendar | IslamicUmalquraCalendar
> = {
    gregorian: GREGORIAN,
    jalali: new PersianCalendar(),
    hijri: new IslamicUmalquraCalendar(),
};

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Normalize an unknown calendar name to a supported one. Unknown values fall
 * back to Gregorian so UI never crashes on bad stored settings.
 */
export function toCalendarType(calendar: string | null | undefined): CalendarType {
    return CALENDAR_TYPES.includes(calendar as CalendarType)
        ? (calendar as CalendarType)
        : 'gregorian';
}

/**
 * Resolve a weekday index to `0` (Sunday) through `6` (Saturday).
 */
export function normalizeWeekStart(value: number | string): number {
    const number = Number(value);
    if (!Number.isInteger(number)) return 6;
    return ((number % 7) + 7) % 7;
}

/**
 * Today's Gregorian ISO date in the given timezone.
 *
 * @param timeZone IANA timezone name, `Asia/Tehran` by default.
 */
export function todayISO(timeZone = 'Asia/Tehran'): string {
    try {
        return todayInZone(timeZone).toString();
    } catch {
        // Invalid timezone: keep the app usable rather than throwing in render.
        return todayInZone('UTC').toString();
    }
}

/**
 * Strictly parse a Gregorian `YYYY-MM-DD` string.
 *
 * Rejects non-strings, non-padded values, impossible dates (e.g. 2026-02-30),
 * and out-of-range months. Returns a Gregorian `CalendarDate` or `null`.
 */
export function parseISODate(iso: unknown): CalendarDate | null {
    if (typeof iso !== 'string') return null;

    const match = ISO_DATE_PATTERN.exec(iso);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const date = new CalendarDate(year, month, day);

    // CalendarDate constrains invalid values (2026-02-30 becomes 2026-02-28),
    // so compare the fields back to the input to detect a silent adjustment.
    if (date.year !== year || date.month !== month || date.day !== day) return null;

    return date;
}

/**
 * Split `YYYY-MM-DD`, optionally followed by a wall-clock `HH:mm[:ss]`.
 *
 * Values with a timezone designator are instants, not wall-clock values, and
 * are rejected. `time` is `''` when absent or out of range.
 */
export function splitDateTime(value: unknown): { date: string; time: string } | null {
    if (typeof value !== 'string') return null;

    const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/.exec(value);
    if (!match || !parseISODate(match[1])) return null;

    const [, date, hour, minute] = match;
    const valid = hour !== undefined && Number(hour) < 24 && Number(minute) < 60;

    return { date, time: valid ? `${hour}:${minute}` : '' };
}

/**
 * Numeric year/month/day of a Gregorian ISO date in a display calendar.
 *
 * Use this for arithmetic and grid building; use `getDateParts()` from the
 * formatting layer when localized labels are needed.
 */
export function calendarParts(
    iso: string,
    calendar: CalendarType = 'gregorian',
): CalendarParts | null {
    const date = parseISODate(iso);
    if (!date) return null;

    const converted = toCalendar(date, CALENDARS[toCalendarType(calendar)]);

    return {
        year: converted.year,
        month: converted.month,
        day: converted.day,
    };
}

/**
 * Add days to a Gregorian ISO date.
 *
 * @returns Gregorian ISO, or `''` for invalid input.
 */
export function addDaysISO(iso: string, days: number): string {
    const date = parseISODate(iso);
    const amount = Number(days);

    if (!date || !Number.isInteger(amount)) return '';

    return date.add({ days: amount }).toString();
}

/**
 * Start of the week containing `iso`.
 *
 * @param weekStart `0` = Sunday ... `6` = Saturday (default: Saturday).
 * @returns Gregorian ISO, or `''` for invalid input.
 */
export function startOfWeekISO(iso: string, weekStart = 6): string {
    const weekday = weekdayOfISO(iso);
    if (weekday === null) return '';

    const start = normalizeWeekStart(weekStart);
    const diff = (weekday - start + 7) % 7;

    return addDaysISO(iso, -diff);
}

/** Inclusive range for a preset, in the selected display calendar. */
export function boundsForPreset(
    preset: DatePreset,
    { calendar = 'gregorian', weekStart = 6, today = todayISO() }: BoundsForPresetOptions = {},
): DateRange {
    const base = parseISODate(today) ? today : todayISO();
    const name = toCalendarType(calendar);

    if (preset === 'today') {
        return { start: base, end: base };
    }

    if (preset === 'week') {
        const start = startOfWeekISO(base, weekStart);
        return { start, end: addDaysISO(start, 6) };
    }

    if (preset === 'month') {
        const parts = calendarParts(base, name);
        if (!parts) return { start: base, end: base };

        const { daysInMonth } = monthGrid(parts.year, parts.month, name, weekStart);
        return {
            start: isoFromCalendarParts(parts.year, parts.month, 1, name) ?? '',
            end: isoFromCalendarParts(parts.year, parts.month, daysInMonth, name) ?? '',
        };
    }

    if (preset === 'year') {
        const parts = calendarParts(base, name);
        if (!parts) return { start: base, end: base };

        const { daysInMonth } = monthGrid(parts.year, 12, name, weekStart);
        return {
            start: isoFromCalendarParts(parts.year, 1, 1, name) ?? '',
            end: isoFromCalendarParts(parts.year, 12, daysInMonth, name) ?? '',
        };
    }

    // Unknown presets behave like "today" so callers have a safe fallback.
    return { start: base, end: base };
}

/**
 * Grid metadata for a calendar month.
 *
 * @param year Year in `calendar`.
 * @param month 1-12.
 * @param weekStart 0 = Sunday ... 6 = Saturday.
 * @returns `offset` is the number of 0-6 blank cells before day 1, relative to
 *   `weekStart`. Invalid input returns zeros.
 */
export function monthGrid(
    year: number,
    month: number,
    calendar: CalendarType = 'gregorian',
    weekStart = 6,
): { daysInMonth: number; offset: number } {
    const y = Number(year);
    const m = Number(month);

    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
        return { daysInMonth: 0, offset: 0 };
    }

    const name = toCalendarType(calendar);
    const cal = CALENDARS[name];
    const firstDay = new CalendarDate(cal, y, m, 1);
    const daysInMonth = cal.getDaysInMonth(firstDay);
    const firstISO = isoFromCalendarParts(y, m, 1, name);
    const offset = firstISO
        ? ((weekdayOfISO(firstISO) ?? 0) - normalizeWeekStart(weekStart) + 7) % 7
        : 0;

    return { daysInMonth, offset };
}

/** Number of days in a calendar month. */
export function daysInMonth(
    year: number,
    month: number,
    calendar: CalendarType = 'gregorian',
): number {
    return monthGrid(year, month, calendar).daysInMonth;
}

/** One cell of a calendar month matrix. */
export interface MonthCell {
    /** Gregorian ISO date, or `null` when the cell cannot be resolved. */
    iso: string | null;
    /** Day number in its own calendar month. */
    day: number;
    /** Whether the cell belongs to the requested month. */
    inMonth: boolean;
}

/**
 * Six-week (42 cell) matrix for a calendar month, including the leading and
 * trailing days of the adjacent months.
 *
 * A fixed 42 cells keeps the grid height stable while navigating months and
 * lets range highlights continue across a month boundary.
 */
export function monthMatrix(
    year: number,
    month: number,
    calendar: CalendarType = 'gregorian',
    weekStart = 6,
): MonthCell[] {
    const { daysInMonth, offset } = monthGrid(year, month, calendar, weekStart);
    const name = toCalendarType(calendar);
    const first = isoFromCalendarParts(year, month, 1, name);
    if (!first || daysInMonth === 0) return [];

    const start = addDaysISO(first, -offset);
    const cells: MonthCell[] = [];

    for (let index = 0; index < 42; index += 1) {
        const iso = addDaysISO(start, index);
        const parts = iso ? calendarParts(iso, name) : null;

        cells.push({
            iso: iso || null,
            day: parts?.day ?? 0,
            inMonth: parts?.year === year && parts?.month === month,
        });
    }

    return cells;
}

/** Whole days between two Gregorian ISO dates (`to - from`). */
export function diffDays(from: string, to: string): number | null {
    const start = parseISODate(from);
    const end = parseISODate(to);
    if (!start || !end) return null;

    const millis = end.toDate('UTC').getTime() - start.toDate('UTC').getTime();
    return Math.round(millis / 86_400_000);
}

/** Clamp a Gregorian ISO date to optional bounds. */
export function clampISO(
    iso: string,
    min?: string | null,
    max?: string | null,
): string {
    if (!parseISODate(iso)) return '';
    if (min && iso < min) return min;
    if (max && iso > max) return max;
    return iso;
}

/**
 * Shift a year/month by a number of months (all three calendars have 12).
 */
export function shiftMonth(
    year: number,
    month: number,
    delta: number,
): { year: number; month: number } | null {
    const y = Number(year);
    const m = Number(month);
    const d = Number(delta);

    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(d)) {
        return null;
    }

    const total = y * 12 + (m - 1) + d;
    const shiftedYear = Math.floor(total / 12);
    const shiftedMonth = ((total % 12) + 12) % 12 + 1;

    return { year: shiftedYear, month: shiftedMonth };
}

/**
 * Convert calendar-specific parts to a Gregorian ISO date.
 *
 * @returns Gregorian ISO, or `null` when the parts are invalid.
 */
export function isoFromCalendarParts(
    year: number,
    month: number,
    day: number,
    calendar: CalendarType = 'gregorian',
): string | null {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);

    if (![y, m, d].every(Number.isInteger) || m < 1 || m > 12 || d < 1) return null;

    const name = toCalendarType(calendar);
    const cal = CALENDARS[name];
    const candidate = new CalendarDate(cal, y, m, d);

    // Reject silently constrained values (e.g. Jalali 1405-08-31).
    if (candidate.year !== y || candidate.month !== m || candidate.day !== d) return null;
    if (cal.getDaysInMonth(candidate) < d) return null;

    return toCalendar(candidate, GREGORIAN).toString();
}

/**
 * Weekday for a Gregorian ISO date.
 *
 * @returns `0` = Sunday ... `6` = Saturday, or `null` if invalid.
 */
export function weekdayOfISO(iso: string): number | null {
    const date = parseISODate(iso);
    if (!date) return null;

    return date.toDate('UTC').getUTCDay();
}

/**
 * Whether a Gregorian ISO date falls on one of the configured weekend days.
 *
 * @param weekendDays Weekday indexes, `0` = Sunday ... `6` = Saturday.
 */
export function isWeekend(iso: string, weekendDays: readonly number[] = [4, 5]): boolean {
    const weekday = weekdayOfISO(iso);
    if (weekday === null) return false;

    return weekendDays.includes(weekday);
}

function toDateObject(value: Date | number | string): Date | null {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }

    if (typeof value === 'number') {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    if (typeof value === 'string') {
        // Date-only strings are calendar dates: build from parts, not `new Date`.
        const dateOnly = parseISODate(value);
        if (dateOnly) return dateOnly.toDate('UTC');

        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    return null;
}

/**
 * Format a timestamp as 24-hour `HH:MM` in a timezone.
 *
 * Date-only strings are treated as midnight UTC (the same instant the date
 * arithmetic uses). Returns `''` for invalid input or timezone.
 */
export function formatTimeInZone(
    dateLike: Date | number | string,
    timeZone = 'Asia/Tehran',
): string {
    const date = toDateObject(dateLike);
    if (!date) return '';

    try {
        const formatter = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        const parts = formatter.formatToParts(date);
        const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
        const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';

        return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
    } catch {
        return '';
    }
}

/**
 * Gregorian calendar date (`YYYY-MM-DD`) of an instant in a timezone.
 */
export function dateInTimeZone(
    dateLike: Date | number | string,
    timeZone = 'Asia/Tehran',
): string {
    const date = toDateObject(dateLike);
    if (!date) return '';

    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        });
        const parts = formatter.formatToParts(date);
        const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
        const year = get('year');
        const month = get('month');
        const day = get('day');

        return year && month && day ? `${year}-${month}-${day}` : '';
    } catch {
        return '';
    }
}

/**
 * Convert a wall-clock date/time in a timezone to a UTC ISO timestamp.
 *
 * Used when a user picks a date with the calendar UI: the backend expects an
 * instant, while the form fields represent Asia/Tehran wall-clock time.
 *
 * @returns UTC ISO string (e.g. `2026-10-24T05:30:00.000Z`), or `''`.
 */
export function zonedDateTimeToISO(
    dateISO: string,
    time: string,
    timeZone = 'Asia/Tehran',
): string {
    if (!parseISODate(dateISO) || !/^\d{2}:\d{2}$/.test(String(time ?? ''))) {
        return '';
    }

    const [year, month, day] = dateISO.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    if (hour > 23 || minute > 59) return '';

    const target = Date.UTC(year, month - 1, day, hour, minute, 0);
    let timestamp = target;

    try {
        const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });

        // Correct the guess by the timezone offset. Two passes cover DST edges.
        for (let attempt = 0; attempt < 3; attempt += 1) {
            const parts = formatter.formatToParts(new Date(timestamp));
            const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
            const actual = Date.UTC(
                get('year'),
                get('month') - 1,
                get('day'),
                get('hour'),
                get('minute'),
                0,
            );
            const delta = target - actual;

            if (delta === 0) break;
            timestamp += delta;
        }

        return new Date(timestamp).toISOString();
    } catch {
        return '';
    }
}
