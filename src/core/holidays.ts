/**
 * Holiday datasets and lookups.
 *
 * A dataset maps Gregorian ISO dates to a list of holiday names, so the same
 * file works regardless of the display calendar. Datasets are plain JSON and
 * can be shipped by the package (see `src/data/holidays`) or supplied by a
 * consumer through the `holidays` prop.
 */

import irDataset from '../data/holidays/ir.json';
import saDataset from '../data/holidays/sa.json';
import aeDataset from '../data/holidays/ae.json';

/** A holiday dataset keyed by Gregorian ISO date. */
export interface HolidayDataset {
    /** ISO 3166-1 alpha-2 country code, e.g. `IR`. */
    country: string;
    /** Human-readable country name. */
    name?: string;
    /** Where the data came from, for attribution. */
    source?: string;
    /** Last update date (`YYYY-MM-DD`). */
    updated?: string;
    /** Gregorian ISO date -> holiday names. */
    days: Record<string, string[]>;
}

/** Country option shown by host apps when choosing a dataset. */
export interface HolidayCountry {
    code: string;
    name: string;
}

/**
 * Validate and freeze a consumer-provided dataset.
 *
 * Throws early (at module load, not in render) when the shape is wrong.
 */
export function defineHolidayDataset(dataset: HolidayDataset): HolidayDataset {
    if (!dataset || typeof dataset !== 'object') {
        throw new TypeError('Holiday dataset must be an object.');
    }

    if (typeof dataset.country !== 'string' || dataset.country.length !== 2) {
        throw new TypeError('Holiday dataset needs a two-letter `country` code.');
    }

    if (!dataset.days || typeof dataset.days !== 'object') {
        throw new TypeError('Holiday dataset needs a `days` object.');
    }

    return dataset;
}

/** Iran holidays (Nowruz, Islamic observances, national days), 1402-1406. */
export const IR_HOLIDAYS = defineHolidayDataset(irDataset as HolidayDataset);

/**
 * Saudi Arabia holidays (Eid al-Fitr, Arafat, Eid al-Adha, Founding Day,
 * National Day), 2024-2029.
 *
 * Islamic dates are computed from the Umm al-Qura calendar; official dates can
 * differ by a day depending on the local moon sighting.
 */
export const SA_HOLIDAYS = defineHolidayDataset(saDataset as HolidayDataset);

/**
 * United Arab Emirates holidays, 2024-2029.
 *
 * Islamic dates are computed from the Umm al-Qura calendar; official dates can
 * differ by a day depending on the local moon sighting.
 */
export const AE_HOLIDAYS = defineHolidayDataset(aeDataset as HolidayDataset);

/** Datasets bundled with the package, keyed by country code. */
export const BUILT_IN_HOLIDAYS: Readonly<Record<string, HolidayDataset>> = Object.freeze({
    IR: IR_HOLIDAYS,
    SA: SA_HOLIDAYS,
    AE: AE_HOLIDAYS,
});

/** Countries with a bundled dataset. */
export const HOLIDAY_COUNTRIES: readonly HolidayCountry[] = Object.freeze([
    { code: 'IR', name: 'Iran' },
    { code: 'SA', name: 'Saudi Arabia' },
    { code: 'AE', name: 'United Arab Emirates' },
]);

/**
 * Resolve a `holidays` prop value to a dataset.
 *
 * Accepts a country code (`'IR'`), a dataset object, or nothing.
 */
export function getHolidayDataset(
    input?: string | HolidayDataset | null,
): HolidayDataset | null {
    if (!input) return null;

    if (typeof input === 'string') {
        return BUILT_IN_HOLIDAYS[input.toUpperCase()] ?? null;
    }

    return defineHolidayDataset(input);
}

/** Holiday names on a Gregorian ISO date. */
export function holidayNames(
    iso: string,
    dataset?: HolidayDataset | null,
): string[] {
    if (!iso || !dataset) return [];

    return dataset.days[iso] ?? [];
}

/** Whether a Gregorian ISO date is a holiday in a dataset. */
export function isHoliday(iso: string, dataset?: HolidayDataset | null): boolean {
    return holidayNames(iso, dataset).length > 0;
}
