<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
    addDaysISO,
    calendarParts,
    diffDays,
    formatDate,
    formatMonthYear,
    holidayNames,
    isWeekend,
    isoFromCalendarParts,
    localizeDigits,
    monthGrid,
    monthMatrix,
    resolveDigitSet,
    shiftMonth,
    startOfWeekISO,
    type CalendarLocale,
    type CalendarType,
    type HolidayDataset,
    type NumberingSystem,
} from '../core/index';

defineOptions({ name: 'CalendarPanel' });

const props = withDefaults(
    defineProps<{
        calendar: CalendarType;
        locale: CalendarLocale;
        weekStart?: number | string;
        mode?: 'single' | 'range';
        /** Selected date in single mode, or the range start in range mode. */
        start?: string;
        /** Range end; empty while the user is picking. */
        end?: string;
        /** Preview day while picking the range end. */
        hover?: string;
        viewYear: number;
        viewMonth: number;
        min?: string;
        max?: string;
        disableFuture?: boolean;
        disablePast?: boolean;
        disabledDates?: readonly string[];
        isDateDisabled?: (iso: string) => boolean;
        showWeekends?: boolean;
        weekendDays?: readonly number[];
        showHolidays?: boolean;
        holidays?: HolidayDataset | null;
        calendars?: readonly CalendarType[];
        numbering?: NumberingSystem;
        today: string;
        maxRangeLength?: number;
        dir?: 'ltr' | 'rtl';
        disabled?: boolean;
        readonly?: boolean;
    }>(),
    {
        weekStart: 6,
        mode: 'single',
        start: '',
        end: '',
        hover: '',
        min: '',
        max: '',
        disableFuture: false,
        disablePast: false,
        disabledDates: () => [],
        isDateDisabled: undefined,
        showWeekends: false,
        weekendDays: () => [4, 5],
        showHolidays: false,
        holidays: null,
        calendars: () => [],
        numbering: 'auto',
        maxRangeLength: 0,
        dir: undefined,
        disabled: false,
        readonly: false,
    },
);

const emit = defineEmits<{
    'update:calendar': [calendar: CalendarType];
    'update:view': [view: { year: number; month: number }];
    select: [iso: string];
    hover: [iso: string | null];
    close: [];
}>();

type ViewMode = 'days' | 'months' | 'years';

const viewMode = ref<ViewMode>('days');
const yearPageStart = ref(0);
const focusedISO = ref(props.start || props.today);
const gridRef = ref<HTMLElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);

const digits = computed(() => resolveDigitSet(props.locale, props.numbering));
const rtl = computed(() => (props.dir ?? props.locale.dir) === 'rtl');

const normalizedWeekStart = computed(() => {
    const value = Number(props.weekStart);
    return Number.isInteger(value) ? ((value % 7) + 7) % 7 : 6;
});

const effectiveMin = computed(() => {
    if (props.disablePast && props.today > (props.min || '')) return props.today;
    return props.min;
});

const effectiveMax = computed(() => {
    if (props.disableFuture && (!props.max || props.today < props.max)) return props.today;
    return props.max;
});

const monthLabel = computed(() =>
    formatMonthYear(props.viewYear, props.viewMonth, {
        calendar: props.calendar,
        locale: props.locale,
        numbering: props.numbering,
    }),
);

const yearLabel = computed(() => localizeDigits(props.viewYear, digits.value));

const weekdayLabels = computed(() =>
    Array.from({ length: 7 }, (_, index) => {
        const weekday = (normalizedWeekStart.value + index) % 7;
        return props.locale.weekdaysShort[weekday] ?? '';
    }),
);

const cells = computed(() =>
    monthMatrix(props.viewYear, props.viewMonth, props.calendar, normalizedWeekStart.value),
);

const weeks = computed(() => {
    const rows = [];
    for (let index = 0; index < cells.value.length; index += 7) {
        rows.push(cells.value.slice(index, index + 7));
    }
    return rows;
});

const monthNames = computed(() => props.locale.months[props.calendar] ?? []);
const activeMonthName = computed(() => monthNames.value[props.viewMonth - 1] ?? monthLabel.value);
const years = computed(() =>
    Array.from({ length: 12 }, (_, index) => yearPageStart.value + index),
);

const previewEnd = computed(() => {
    if (props.mode !== 'range') return '';

    if (props.start && !props.end && props.hover) return props.hover;
    return props.end;
});

function isDisabled(iso: string): boolean {
    if (!iso) return true;
    if (effectiveMin.value && iso < effectiveMin.value) return true;
    if (effectiveMax.value && iso > effectiveMax.value) return true;
    if (props.disabledDates.includes(iso)) return true;
    if (props.isDateDisabled?.(iso)) return true;

    if (
        props.mode === 'range' &&
        props.start &&
        !props.end &&
        props.maxRangeLength > 0
    ) {
        const distance = Math.abs(diffDays(props.start, iso) ?? 0) + 1;
        if (distance > props.maxRangeLength) return true;
    }

    return false;
}

function isSelected(iso: string): boolean {
    return props.mode === 'single' ? iso === props.start : false;
}

function isRangeStart(iso: string): boolean {
    return props.mode === 'range' && !!props.start && iso === props.start;
}

function isRangeEnd(iso: string): boolean {
    return props.mode === 'range' && !!props.end && iso === props.end;
}

function isInRange(iso: string): boolean {
    if (props.mode !== 'range') return false;
    if (!props.start || !previewEnd.value) return false;

    const [from, to] =
        props.start <= previewEnd.value
            ? [props.start, previewEnd.value]
            : [previewEnd.value, props.start];

    return iso > from && iso < to;
}

/** Position of a day on the continuous range highlight. */
function band(iso: string): 'start' | 'middle' | 'end' | undefined {
    if (props.mode !== 'range' || !props.start || !previewEnd.value) return undefined;

    const [from, to] =
        props.start <= previewEnd.value
            ? [props.start, previewEnd.value]
            : [previewEnd.value, props.start];

    if (from === to || iso < from || iso > to) return undefined;
    if (iso === from) return 'start';
    return iso === to ? 'end' : 'middle';
}

function holidayList(iso: string): string[] {
    if (!props.showHolidays) return [];
    return holidayNames(iso, props.holidays);
}

function weekendDay(iso: string): boolean {
    return props.showWeekends && isWeekend(iso, props.weekendDays);
}

function isToday(iso: string): boolean {
    return iso === props.today;
}

function shiftView(months: number) {
    const next = shiftMonth(props.viewYear, props.viewMonth, months);
    if (!next) return;

    emit('update:view', next);
}

function shiftYears(yearsDelta: number) {
    emit('update:view', {
        year: props.viewYear + yearsDelta,
        month: props.viewMonth,
    });
}

/**
 * The clicked button disappears with its view. Keep focus inside the panel, so
 * the keyboard (and Escape) still belongs to the picker.
 */
function focusInView(...selectors: string[]) {
    nextTick(() => {
        const found = selectors
            .map((selector) => panelEl.value?.querySelector<HTMLElement>(selector))
            .find(Boolean);
        found?.focus({ preventScroll: true });
    });
}

function openMonths() {
    viewMode.value = 'months';
    focusInView('.jhg-choice--active');
}

function openYears() {
    yearPageStart.value = Math.floor(props.viewYear / 12) * 12;
    viewMode.value = 'years';
    focusInView('.jhg-choice--active', '.jhg-choice');
}

function selectMonth(month: number) {
    emit('update:view', { year: props.viewYear, month });
    viewMode.value = 'days';
    focusInView('.jhg-day[tabindex="0"]');
}

function selectYear(year: number) {
    yearPageStart.value = Math.floor(year / 12) * 12;
    emit('update:view', { year, month: props.viewMonth });
    viewMode.value = 'days';
    focusInView('.jhg-day[tabindex="0"]');
}

function shiftYearPage(direction: number) {
    yearPageStart.value += direction * 12;
}

function selectCell(iso: string, inMonth: boolean) {
    if (isDisabled(iso)) return;

    if (!inMonth) {
        const parts = calendarParts(iso, props.calendar);
        if (parts) {
            emit('update:view', { year: parts.year, month: parts.month });
        }
    }

    focusedISO.value = iso;
    emit('select', iso);
}

function hoverCell(iso: string) {
    if (props.mode !== 'range' || !props.start || props.end) return;
    if (isDisabled(iso)) return;
    emit('hover', iso);
}

function clearHover() {
    if (props.mode !== 'range') return;
    emit('hover', null);
}

function focusCell(iso: string, { keyboard = false } = {}) {
    if (!iso) return;

    focusedISO.value = iso;
    const parts = calendarParts(iso, props.calendar);

    if (parts && (parts.year !== props.viewYear || parts.month !== props.viewMonth)) {
        emit('update:view', { year: parts.year, month: parts.month });
    }

    // Keyboard users get the same range preview as the pointer.
    if (keyboard) hoverCell(iso);

    nextTick(() => {
        // Only a key press may scroll: on open the popover is not yet placed.
        gridRef.value
            ?.querySelector<HTMLElement>(`[data-jhg-date="${iso}"]`)
            ?.focus({ preventScroll: !keyboard });
    });
}

function moveFocus(days: number) {
    const next = addDaysISO(focusedISO.value || props.today, days);
    if (next) focusCell(next, { keyboard: true });
}

function moveByMonth(months: number) {
    const parts = calendarParts(focusedISO.value || props.today, props.calendar);
    if (!parts) return;

    const next = shiftMonth(parts.year, parts.month, months);
    if (!next) return;

    const { daysInMonth } = monthGrid(next.year, next.month, props.calendar);
    const day = Math.min(parts.day, daysInMonth);
    const iso = isoFromCalendarParts(next.year, next.month, day, props.calendar);

    if (iso) focusCell(iso, { keyboard: true });
}

function moveByYear(yearsDelta: number) {
    const parts = calendarParts(focusedISO.value || props.today, props.calendar);
    if (!parts) return;

    const { daysInMonth } = monthGrid(parts.year + yearsDelta, parts.month, props.calendar);
    const day = Math.min(parts.day, daysInMonth);
    const iso = isoFromCalendarParts(parts.year + yearsDelta, parts.month, day, props.calendar);

    if (iso) focusCell(iso, { keyboard: true });
}

function onGridKeydown(event: KeyboardEvent) {
    switch (event.key) {
        case 'ArrowLeft':
            event.preventDefault();
            moveFocus(rtl.value ? 1 : -1);
            break;
        case 'ArrowRight':
            event.preventDefault();
            moveFocus(rtl.value ? -1 : 1);
            break;
        case 'ArrowUp':
            event.preventDefault();
            moveFocus(-7);
            break;
        case 'ArrowDown':
            event.preventDefault();
            moveFocus(7);
            break;
        case 'Home':
            event.preventDefault();
            focusCell(startOfWeekISO(focusedISO.value || props.today, normalizedWeekStart.value), {
                keyboard: true,
            });
            break;
        case 'End': {
            event.preventDefault();
            const start = startOfWeekISO(
                focusedISO.value || props.today,
                normalizedWeekStart.value,
            );
            focusCell(addDaysISO(start, 6), { keyboard: true });
            break;
        }
        case 'PageUp':
            event.preventDefault();
            if (event.shiftKey) {
                moveByYear(-1);
            } else {
                moveByMonth(-1);
            }
            break;
        case 'PageDown':
            event.preventDefault();
            if (event.shiftKey) {
                moveByYear(1);
            } else {
                moveByMonth(1);
            }
            break;
    }
}

function resetFocus() {
    viewMode.value = 'days';
    focusCell(props.start || props.today);
}

function switchCalendar(calendar: CalendarType) {
    if (calendar === props.calendar) return;
    emit('update:calendar', calendar);
}

watch(
    () => props.calendar,
    () => {
        viewMode.value = 'days';
        focusedISO.value = props.start || props.today;
    },
);

watch(
    () => props.start,
    (value) => {
        if (value) focusedISO.value = value;
    },
);

watch(
    () => [props.viewYear, props.viewMonth],
    () => {
        const matrix = monthMatrix(
            props.viewYear,
            props.viewMonth,
            props.calendar,
            normalizedWeekStart.value,
        );

        if (matrix.some((cell) => cell.iso === focusedISO.value)) return;

        const current = calendarParts(focusedISO.value, props.calendar);
        const { daysInMonth } = monthGrid(
            props.viewYear,
            props.viewMonth,
            props.calendar,
            normalizedWeekStart.value,
        );
        const day = Math.min(current?.day ?? 1, daysInMonth);

        const iso = isoFromCalendarParts(
            props.viewYear,
            props.viewMonth,
            day,
            props.calendar,
        );

        if (iso) focusedISO.value = iso;
    },
);

defineExpose({ resetFocus });
</script>

<template>
    <div
        ref="panelEl"
        class="jhg-panel"
        :data-jhg-mode="mode"
        :lang="locale.code"
        :dir="rtl ? 'rtl' : 'ltr'"
        :data-jhg-view="viewMode"
        :data-jhg-locked="disabled ? 'disabled' : readonly ? 'readonly' : undefined"
        :aria-label="monthLabel"
    >
        <div class="jhg-header">
            <button
                type="button"
                class="jhg-nav"
                :aria-label="viewMode === 'days' ? locale.ui.previousMonth : locale.ui.previousYear"
                @click="
                    viewMode === 'days'
                        ? shiftView(-1)
                        : viewMode === 'months'
                          ? shiftYears(-1)
                          : shiftYearPage(-1)
                "
            >
                <svg
                    class="jhg-nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path d="M15 18l-6-6 6-6" />
                </svg>
            </button>

            <div class="jhg-title">
                <button
                    v-if="viewMode === 'days'"
                    type="button"
                    class="jhg-title-button"
                    :aria-label="locale.ui.chooseMonth"
                    @click="openMonths"
                >
                    {{ activeMonthName }}
                </button>
                <button
                    v-if="viewMode !== 'years'"
                    type="button"
                    class="jhg-title-button"
                    :aria-label="locale.ui.chooseYear"
                    @click="openYears"
                >
                    {{ yearLabel }}
                </button>
                <span v-else class="jhg-title-static">
                    {{ localizeDigits(yearPageStart, digits) }} –
                    {{ localizeDigits(yearPageStart + 11, digits) }}
                </span>
            </div>

            <button
                type="button"
                class="jhg-nav"
                :aria-label="viewMode === 'days' ? locale.ui.nextMonth : locale.ui.nextYear"
                @click="
                    viewMode === 'days'
                        ? shiftView(1)
                        : viewMode === 'months'
                          ? shiftYears(1)
                          : shiftYearPage(1)
                "
            >
                <svg
                    class="jhg-nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <path d="M9 18l6-6-6-6" />
                </svg>
            </button>
        </div>

        <template v-if="viewMode === 'days'">
            <div class="jhg-weekdays" aria-hidden="true">
                <div v-for="(label, index) in weekdayLabels" :key="index">{{ label }}</div>
            </div>

            <div
                ref="gridRef"
                class="jhg-grid"
                role="grid"
                :aria-disabled="disabled ? 'true' : undefined"
                :aria-readonly="readonly ? 'true' : undefined"
                @keydown="onGridKeydown"
                @mouseleave="clearHover"
            >
                <div v-for="(week, weekIndex) in weeks" :key="weekIndex" class="jhg-week" role="row">
                    <button
                        v-for="(cell, cellIndex) in week"
                        :key="cell.iso ?? `empty-${cellIndex}`"
                        type="button"
                        class="jhg-day"
                        role="gridcell"
                        :tabindex="cell.iso && cell.iso === focusedISO ? 0 : -1"
                        :aria-label="
                            cell.iso
                                ? formatDate(cell.iso, {
                                      calendar,
                                      locale,
                                      style: 'long',
                                      weekday: true,
                                      numbering,
                                  })
                                : undefined
                        "
                        :aria-current="cell.iso && isToday(cell.iso) ? 'date' : undefined"
                        :aria-selected="
                            cell.iso
                                ? isSelected(cell.iso) ||
                                  isRangeStart(cell.iso) ||
                                  isRangeEnd(cell.iso)
                                : undefined
                        "
                        :aria-disabled="cell.iso ? disabled || isDisabled(cell.iso) : undefined"
                        :data-jhg-date="cell.iso"
                        :data-jhg-today="cell.iso && isToday(cell.iso) ? 'true' : undefined"
                        :data-jhg-selected="
                            cell.iso && isSelected(cell.iso) ? 'true' : undefined
                        "
                        :data-jhg-range-start="
                            cell.iso && isRangeStart(cell.iso) ? 'true' : undefined
                        "
                        :data-jhg-range-end="
                            cell.iso && isRangeEnd(cell.iso) ? 'true' : undefined
                        "
                        :data-jhg-in-range="
                            cell.iso && isInRange(cell.iso) ? 'true' : undefined
                        "
                        :data-jhg-band="cell.iso ? band(cell.iso) : undefined"
                        :data-jhg-hover="
                            cell.iso && cell.iso === hover && !end ? 'true' : undefined
                        "
                        :data-jhg-disabled="
                            cell.iso && isDisabled(cell.iso) ? 'true' : undefined
                        "
                        :data-jhg-outside="cell.inMonth ? undefined : 'true'"
                        :data-jhg-holiday="
                            cell.iso && holidayList(cell.iso).length ? 'true' : undefined
                        "
                        :data-jhg-weekend="
                            cell.iso && weekendDay(cell.iso) ? 'true' : undefined
                        "
                        :title="
                            cell.iso && holidayList(cell.iso).length
                                ? holidayList(cell.iso).join(' · ')
                                : undefined
                        "
                        @click="cell.iso && selectCell(cell.iso, cell.inMonth)"
                        @mouseenter="cell.iso && hoverCell(cell.iso)"
                    >
                        {{ localizeDigits(cell.day, digits) }}
                    </button>
                </div>
            </div>
        </template>

        <div v-else-if="viewMode === 'months'" class="jhg-choice-grid">
            <button
                v-for="(name, index) in monthNames"
                :key="name"
                type="button"
                class="jhg-choice"
                :class="{ 'jhg-choice--active': index + 1 === viewMonth }"
                @click="selectMonth(index + 1)"
            >
                {{ name }}
            </button>
        </div>

        <div v-else class="jhg-choice-grid">
            <button
                v-for="year in years"
                :key="year"
                type="button"
                class="jhg-choice"
                :class="{ 'jhg-choice--active': year === viewYear }"
                @click="selectYear(year)"
            >
                {{ localizeDigits(year, digits) }}
            </button>
        </div>

        <div
            v-if="calendars.length > 1"
            class="jhg-switcher"
            role="group"
            :aria-label="locale.ui.calendar"
        >
            <button
                v-for="option in calendars"
                :key="option"
                type="button"
                class="jhg-switcher-button"
                :class="{ 'jhg-switcher-button--active': option === calendar }"
                :aria-pressed="option === calendar ? 'true' : 'false'"
                @click="switchCalendar(option)"
            >
                {{ locale.ui[option] }}
            </button>
        </div>
    </div>
</template>
