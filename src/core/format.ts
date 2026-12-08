/**
 * Localized formatting on top of the calendar arithmetic.
 *
 * `formatDate()` and friends accept an optional locale. When omitted, the
 * locale follows the display calendar: Gregorian -> English, Jalali ->
 * Persian, Hijri -> Arabic.
 */

import { calendarParts, formatTimeInZone, weekdayOfISO } from './calendar';
import type { CalendarType, DateStyle } from './constants';
import {
    DEFAULT_LOCALE_FOR_CALENDAR,
    getLocale,
    type CalendarLocale,
    type CalendarLocaleUi,
    type DigitSet,
    type Direction,
    type LocaleCode,
} from './locales';

/** How numbers are rendered: locale default, forced Latin, or locale digits. */
export type NumberingSystem = 'auto' | 'latin' | 'native';

/** Partial locale used to tweak labels without defining a whole language. */
export interface LocaleOverrides {
    code?: LocaleCode | string;
    dir?: Direction;
    digits?: DigitSet;
    months?: Partial<Record<CalendarType, readonly string[]>>;
    monthsShort?: Partial<Record<CalendarType, readonly string[]>>;
    weekdays?: readonly string[];
    weekdaysShort?: readonly string[];
    weekdaysMin?: readonly string[];
    ui?: Partial<CalendarLocaleUi>;
}

/** Anything accepted as a locale argument. */
export type LocaleInput = LocaleCode | (string & {}) | LocaleOverrides;

/** Calendar-specific parts of a Gregorian ISO date, including localized labels. */
export interface DateParts {
    year: number;
    month: number;
    day: number;
    monthLong: string;
    monthShort: string;
    weekdayLong: string;
    weekdayShort: string;
}

/** Options for `formatDate()`. */
export interface FormatDateOptions {
    calendar?: CalendarType;
    locale?: LocaleInput;
    style?: DateStyle;
    /** Prefix the weekday name. */
    weekday?: boolean;
    /** Include the year (default `true`). */
    year?: boolean;
    numbering?: NumberingSystem;
}

/** Options for `formatDateRange()`. */
export interface FormatDateRangeOptions {
    calendar?: CalendarType;
    locale?: LocaleInput;
    style?: DateStyle;
    numbering?: NumberingSystem;
}

/** Options for `formatMonthYear()`. */
export interface FormatMonthYearOptions {
    calendar?: CalendarType;
    locale?: LocaleInput;
    style?: 'long' | 'short';
    numbering?: NumberingSystem;
}

/** Options for `formatWeekday()`. */
export interface FormatWeekdayOptions {
    locale?: LocaleInput;
    style?: 'long' | 'short' | 'min';
    numbering?: NumberingSystem;
}

const ASCII_DIGITS = '0123456789';

const DIGIT_MAPS: Record<DigitSet, string> = {
    latin: ASCII_DIGITS,
    persian: '۰۱۲۳۴۵۶۷۸۹',
    arabic: '٠١٢٣٤٥٦٧٨٩',
};

const RTL_CODES = new Set(['fa', 'ar']);

/**
 * Resolve a locale argument into a complete locale object.
 *
 * - `undefined` -> the default locale for the calendar.
 * - a code (`'fa'`) -> that language.
 * - an object -> the closest language merged with the provided overrides.
 */
export function resolveLocale(
    calendar: CalendarType,
    locale?: LocaleInput | null,
): CalendarLocale {
    const fallbackCode = DEFAULT_LOCALE_FOR_CALENDAR[calendar] ?? 'en';

    if (!locale) {
        return getLocale(fallbackCode);
    }

    if (typeof locale === 'string') {
        return getLocale(locale.toLowerCase());
    }

    const base = getLocale((locale.code ?? fallbackCode).toLowerCase());

    return {
        code: base.code,
        dir: locale.dir ?? base.dir,
        digits: locale.digits ?? base.digits,
        months: { ...base.months, ...locale.months },
        monthsShort: { ...base.monthsShort, ...locale.monthsShort },
        weekdays: locale.weekdays ?? base.weekdays,
        weekdaysShort: locale.weekdaysShort ?? base.weekdaysShort,
        weekdaysMin: locale.weekdaysMin ?? base.weekdaysMin,
        ui: { ...base.ui, ...locale.ui },
    };
}

/** Whether the locale writes right-to-left. */
export function isRtlLocale(locale: CalendarLocale): boolean {
    return locale.dir === 'rtl' || RTL_CODES.has(locale.code);
}

/** Resolve which numeral system should be used for display. */
export function resolveDigitSet(
    locale: CalendarLocale,
    numbering: NumberingSystem = 'auto',
): DigitSet {
    if (numbering === 'latin') return 'latin';
    if (numbering === 'native') return locale.digits;
    return locale.digits;
}

/** Replace ASCII digits with the target numeral system. */
export function localizeDigits(
    value: number | string,
    digits: DigitSet = 'latin',
): string {
    const text = String(value);
    if (digits === 'latin') return text;

    const map = DIGIT_MAPS[digits];
    return text.replace(/[0-9]/g, (digit) => map[Number(digit)] ?? digit);
}

/** Convert Persian/Arabic digits back to ASCII so values can be parsed. */
export function toLatinDigits(value: string): string {
    return value
        .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
        .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function pad(value: number, length = 2): string {
    return String(value).padStart(length, '0');
}

function separatorFor(locale: CalendarLocale): string {
    return isRtlLocale(locale) ? '، ' : ', ';
}

/**
 * Calendar-specific parts for a Gregorian ISO date, with localized labels.
 */
export function getDateParts(
    iso: string,
    calendar: CalendarType = 'gregorian',
    locale?: LocaleInput | null,
): DateParts | null {
    const parts = calendarParts(iso, calendar);
    if (!parts) return null;

    const resolved = resolveLocale(calendar, locale);
    const monthIndex = parts.month - 1;
    const weekday = weekdayOfISO(iso);

    return {
        year: parts.year,
        month: parts.month,
        day: parts.day,
        monthLong: resolved.months[calendar]?.[monthIndex] ?? String(parts.month),
        monthShort: resolved.monthsShort[calendar]?.[monthIndex] ?? String(parts.month),
        weekdayLong: weekday === null ? '' : (resolved.weekdays[weekday] ?? ''),
        weekdayShort: weekday === null ? '' : (resolved.weekdaysShort[weekday] ?? ''),
    };
}

/**
 * Format a Gregorian ISO date for display.
 *
 * Styles:
 * - `long`: `October 24, 2026` / `۲ آبان ۱۴۰۵`
 * - `short`: `Oct 24, 2026` / `۲ آبان ۱۴۰۵`
 * - `numeric`: `2026-10-24` / `۱۴۰۵/۰۸/۰۲`
 *
 * `weekday` is ignored for the numeric style. `year: false` omits the year.
 */
export function formatDate(
    iso: string,
    {
        calendar = 'gregorian',
        locale,
        style = 'long',
        weekday = false,
        year = true,
        numbering = 'auto',
    }: FormatDateOptions = {},
): string {
    const parts = getDateParts(iso, calendar, locale);
    if (!parts) return '';

    const resolved = resolveLocale(calendar, locale);
    const digits = resolveDigitSet(resolved, numbering);
    const day = localizeDigits(parts.day, digits);
    const yearLabel = localizeDigits(parts.year, digits);

    if (style === 'numeric') {
        const separator = calendar === 'gregorian' ? '-' : '/';
        return [
            localizeDigits(pad(parts.year, 4), digits),
            localizeDigits(pad(parts.month), digits),
            localizeDigits(pad(parts.day), digits),
        ].join(separator);
    }

    const monthName = style === 'short' ? parts.monthShort : parts.monthLong;
    const rtl = isRtlLocale(resolved);
    const datePart = rtl
        ? `${day} ${monthName}${year ? ` ${yearLabel}` : ''}`
        : `${monthName} ${day}${year ? `, ${yearLabel}` : ''}`;

    if (!weekday) return datePart;

    const weekdayName =
        style === 'short' ? parts.weekdayShort : parts.weekdayLong;

    return `${weekdayName}${separatorFor(resolved)}${datePart}`;
}

/**
 * Format an inclusive date range.
 *
 * Collapses repeated parts when both dates share a month or year:
 * - `Aban 2 – Aban 8, 1405`
 * - `۲ – ۸ آبان ۱۴۰۵`
 * - `Esfand 29, 1404 – Farvardin 2, 1405`
 */
export function formatDateRange(
    startISO: string,
    endISO: string,
    {
        calendar = 'gregorian',
        locale,
        style = 'short',
        numbering = 'auto',
    }: FormatDateRangeOptions = {},
): string {
    const start = getDateParts(startISO, calendar, locale);
    const end = getDateParts(endISO, calendar, locale);
    if (!start || !end) return '';

    if (startISO === endISO) {
        return formatDate(startISO, { calendar, locale, style, numbering });
    }

    const resolved = resolveLocale(calendar, locale);
    const digits = resolveDigitSet(resolved, numbering);
    const rtl = isRtlLocale(resolved);

    if (style === 'numeric') {
        const format = (iso: string) => formatDate(iso, { calendar, locale, style, numbering });
        return `${format(startISO)} – ${format(endISO)}`;
    }

    const monthName = (parts: DateParts) =>
        style === 'short' ? parts.monthShort : parts.monthLong;

    if (start.year === end.year && start.month === end.month) {
        if (rtl) {
            return `${localizeDigits(start.day, digits)} – ${localizeDigits(end.day, digits)} ${monthName(start)} ${localizeDigits(start.year, digits)}`;
        }

        return `${monthName(start)} ${localizeDigits(start.day, digits)} – ${localizeDigits(end.day, digits)}, ${localizeDigits(start.year, digits)}`;
    }

    if (start.year === end.year) {
        if (rtl) {
            return `${localizeDigits(start.day, digits)} ${monthName(start)} – ${localizeDigits(end.day, digits)} ${monthName(end)} ${localizeDigits(start.year, digits)}`;
        }

        return `${monthName(start)} ${localizeDigits(start.day, digits)} – ${monthName(end)} ${localizeDigits(end.day, digits)}, ${localizeDigits(start.year, digits)}`;
    }

    if (rtl) {
        return `${localizeDigits(start.day, digits)} ${monthName(start)} ${localizeDigits(start.year, digits)} – ${localizeDigits(end.day, digits)} ${monthName(end)} ${localizeDigits(end.year, digits)}`;
    }

    return `${monthName(start)} ${localizeDigits(start.day, digits)}, ${localizeDigits(start.year, digits)} – ${monthName(end)} ${localizeDigits(end.day, digits)}, ${localizeDigits(end.year, digits)}`;
}

/** Format a month name and year, e.g. `Azar 1405` / `آذر ۱۴۰۵`. */
export function formatMonthYear(
    year: number,
    month: number,
    {
        calendar = 'gregorian',
        locale,
        style = 'long',
        numbering = 'auto',
    }: FormatMonthYearOptions = {},
): string {
    const resolved = resolveLocale(calendar, locale);
    const digits = resolveDigitSet(resolved, numbering);
    const index = Math.min(Math.max(month, 1), 12) - 1;
    const names = style === 'short' ? resolved.monthsShort : resolved.months;

    return `${names[calendar]?.[index] ?? month} ${localizeDigits(year, digits)}`;
}

/** Format the weekday of a Gregorian ISO date. */
export function formatWeekday(
    iso: string,
    { locale, style = 'long' }: FormatWeekdayOptions = {},
): string {
    const weekday = weekdayOfISO(iso);
    if (weekday === null) return '';

    const resolved = resolveLocale('gregorian', locale);
    const names =
        style === 'min'
            ? resolved.weekdaysMin
            : style === 'short'
              ? resolved.weekdaysShort
              : resolved.weekdays;

    return names[weekday] ?? '';
}

/** Format a 24-hour `HH:MM` time with the locale's digits, optionally as 12-hour. */
export function formatTimeValue(
    time: string,
    {
        calendar = 'gregorian',
        locale,
        numbering = 'auto',
        hourFormat = 24,
    }: {
        calendar?: CalendarType;
        locale?: LocaleInput;
        numbering?: NumberingSystem;
        hourFormat?: 12 | 24;
    } = {},
): string {
    const resolved = resolveLocale(calendar, locale);
    const digits = resolveDigitSet(resolved, numbering);
    const match = /^(\d{2}):(\d{2})$/.exec(time);

    if (hourFormat !== 12 || !match) return localizeDigits(time, digits);

    const hour = Number(match[1]);
    const clock = `${pad(hour % 12 || 12)}:${match[2]}`;

    return `${localizeDigits(clock, digits)} ${hour >= 12 ? resolved.ui.pm : resolved.ui.am}`;
}

/** Format a timestamp as `HH:MM` in a timezone, with localized digits. */
export function formatTimeOfDay(
    dateLike: Date | number | string,
    timeZone = 'Asia/Tehran',
    options: { locale?: LocaleInput; calendar?: CalendarType; numbering?: NumberingSystem } = {},
): string {
    const time = formatTimeInZone(dateLike, timeZone);
    if (!time) return '';

    return formatTimeValue(time, options);
}
