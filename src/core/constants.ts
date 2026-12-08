/**
 * Calendar names and display labels.
 *
 * Storage/transport is always a Gregorian ISO date (`YYYY-MM-DD`); Jalali and
 * Hijri are display-only projections of that date.
 */

/** Supported calendar names used throughout the package. */
export type CalendarType = 'gregorian' | 'jalali' | 'hijri';

/** Supported calendar names, in display order. */
export const CALENDAR_TYPES = ['gregorian', 'jalali', 'hijri'] as const;

/** Unicode/CLDR calendar identifiers for each supported calendar. */
export const CALENDAR_IDS: Record<CalendarType, string> = {
    gregorian: 'gregory',
    jalali: 'persian',
    hijri: 'islamic-umalqura',
};

/** Full English month names, indexed by calendar then month (1-based month - 1). */
export const MONTHS: Record<CalendarType, readonly string[]> = {
    gregorian: [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
    ],
    jalali: [
        'Farvardin',
        'Ordibehesht',
        'Khordad',
        'Tir',
        'Mordad',
        'Shahrivar',
        'Mehr',
        'Aban',
        'Azar',
        'Dey',
        'Bahman',
        'Esfand',
    ],
    hijri: [
        'Muharram',
        'Safar',
        'Rabi al-Awwal',
        'Rabi al-Thani',
        'Jumada al-Awwal',
        'Jumada al-Thani',
        'Rajab',
        'Shaban',
        'Ramadan',
        'Shawwal',
        'Dhu al-Qadah',
        'Dhu al-Hijjah',
    ],
};

/** Compact English month names, for axes/grids where space is tight. */
export const MONTHS_SHORT: Record<CalendarType, readonly string[]> = {
    gregorian: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    jalali: ['Far', 'Ord', 'Kho', 'Tir', 'Mor', 'Sha', 'Meh', 'Aba', 'Aza', 'Dey', 'Bah', 'Esf'],
    hijri: [
        'Muh',
        'Saf',
        'Rab I',
        'Rab II',
        'Jum I',
        'Jum II',
        'Raj',
        'Sha',
        'Ram',
        'Shaw',
        'Dhu Q',
        'Dhu H',
    ],
};

/** Full English weekday names, Sunday-first. */
export const WEEKDAYS = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
] as const;

/** Compact English weekday names, Sunday-first. */
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Display styles accepted by `formatDate()`. */
export type DateStyle = 'long' | 'short' | 'numeric';

/** Default preferences shared by pages before/without stored settings. */
export const DEFAULT_SETTINGS = Object.freeze({
    calendar: 'jalali' as CalendarType,
    week_start: 6,
    weekend_days: Object.freeze([4, 5]) as readonly number[],
    show_holidays: true,
    holiday_country: 'IR',
});

/** Shape of the per-user calendar preferences stored by a host app. */
export interface CalendarSettings {
    calendar: CalendarType;
    week_start: number;
    weekend_days: readonly number[];
    show_holidays: boolean;
    holiday_country: string;
}
