import { describe, expect, it } from 'vitest';
import {
    boundsForPreset,
    calendarParts,
    formatDate,
    isoFromCalendarParts,
    monthMatrix,
    parseISODate,
    zonedDateTimeToISO,
    type CalendarType,
} from '../src/core';

describe('conversion', () => {
    it.each([
        ['jalali', 'persian'],
        ['hijri', 'islamic-umalqura'],
    ] as const)('%s matches ICU and round-trips, 2000-2040', (calendar, icu) => {
        const format = new Intl.DateTimeFormat(`en-US-u-ca-${icu}`, {
            timeZone: 'UTC',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
        });
        const failures: string[] = [];

        for (let time = Date.UTC(2000, 0, 1); time < Date.UTC(2040, 0, 1); time += 86_400_000) {
            const iso = new Date(time).toISOString().slice(0, 10);
            const expected = Object.fromEntries(
                format.formatToParts(new Date(time)).map((part) => [part.type, part.value]),
            );
            const parts = calendarParts(iso, calendar as CalendarType)!;

            if (
                parts.year !== parseInt(expected.year, 10) ||
                parts.month !== Number(expected.month) ||
                parts.day !== Number(expected.day) ||
                isoFromCalendarParts(parts.year, parts.month, parts.day, calendar) !== iso
            ) {
                failures.push(iso);
            }
        }

        expect(failures).toEqual([]);
    });

    it('rejects impossible dates', () => {
        expect(parseISODate('2026-02-30')).toBeNull();
        expect(isoFromCalendarParts(1405, 8, 31, 'jalali')).toBeNull();
    });
});

describe('helpers', () => {
    it('formats per calendar', () => {
        expect(formatDate('2026-10-24', { calendar: 'jalali' })).toBe('۲ آبان ۱۴۰۵');
        expect(formatDate('2026-10-24', { calendar: 'jalali', style: 'numeric', numbering: 'latin' })).toBe('1405/08/02');
        expect(formatDate('2026-10-24')).toBe('October 24, 2026');
    });

    it('builds a 42 cell matrix', () => {
        expect(monthMatrix(1405, 9, 'jalali')).toHaveLength(42);
    });

    it('computes Jalali year bounds', () => {
        expect(boundsForPreset('year', { calendar: 'jalali', today: '2026-10-24' })).toEqual({
            start: '2026-03-21',
            end: '2027-03-20',
        });
    });

    it('converts Tehran wall-clock time to UTC', () => {
        expect(zonedDateTimeToISO('2026-10-24', '09:00')).toBe('2026-10-24T05:30:00.000Z');
    });
});
