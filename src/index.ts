/**
 * jhg-calendar
 *
 * Gregorian, Jalali (Persian) and Hijri (Umm al-Qura) date utilities plus Vue 3
 * date and range pickers. Storage stays Gregorian ISO; the other calendars are
 * display-only projections.
 */

import type { App, Plugin } from 'vue';
import CalendarDateInput from './components/CalendarDateInput.vue';
import CalendarRangeInput from './components/CalendarRangeInput.vue';

export * from './core/index';

export { CalendarDateInput, CalendarRangeInput };

/** Options accepted by the Vue plugin. */
export interface JhgCalendarOptions {
    /** Registered name for the single-date picker. */
    dateInputName?: string;
    /** Registered name for the range picker. */
    rangeInputName?: string;
}

/**
 * `app.use(JhgCalendar)` registers `<CalendarDateInput>` and
 * `<CalendarRangeInput>`.
 */
export const JhgCalendar: Plugin<[JhgCalendarOptions?]> = {
    install(app: App, options: JhgCalendarOptions = {}) {
        app.component(options.dateInputName ?? 'CalendarDateInput', CalendarDateInput);
        app.component(options.rangeInputName ?? 'CalendarRangeInput', CalendarRangeInput);
    },
};

export default JhgCalendar;
