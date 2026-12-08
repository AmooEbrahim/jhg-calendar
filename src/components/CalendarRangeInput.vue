<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import CalendarPanel from './CalendarPanel.vue';
import PickerSurface from './PickerSurface.vue';
import { usePopoverPlacement } from '../composables/usePopoverPlacement';
import {
    CALENDAR_TYPES,
    addDaysISO,
    boundsForPreset,
    calendarParts,
    clampISO,
    diffDays,
    formatDate,
    formatDateRange,
    getHolidayDataset,
    normalizeRange,
    parseISODate,
    resolveLocale,
    todayISO,
    type CalendarRange,
    type CalendarType,
    type DatePreset,
    type HolidayDataset,
    type LocaleInput,
    type NumberingSystem,
} from '../core/index';
import '../styles/calendar.css';

defineOptions({ name: 'CalendarRangeInput', inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** `{ start, end }` in Gregorian ISO, or `null`. */
        modelValue?: CalendarRange | null;
        calendar?: CalendarType;
        locale?: LocaleInput;
        weekStart?: number | string;
        min?: string;
        max?: string;
        placeholder?: string;
        theme?: 'auto' | 'light' | 'dark';
        dir?: 'auto' | 'ltr' | 'rtl';
        size?: 'sm' | 'md' | 'lg';
        disabled?: boolean;
        readonly?: boolean;
        clearable?: boolean;
        mode?: 'popover' | 'inline' | 'modal';
        showSwitcher?: boolean;
        calendars?: readonly CalendarType[];
        disableFuture?: boolean;
        disablePast?: boolean;
        disabledDates?: readonly string[];
        isDateDisabled?: (iso: string) => boolean;
        showWeekends?: boolean;
        weekendDays?: readonly number[];
        showHolidays?: boolean;
        holidays?: string | HolidayDataset | null;
        holidayCountry?: string;
        numbering?: NumberingSystem;
        today?: string;
        timeZone?: string;
        /** Maximum span in days (inclusive). `0` disables the limit. */
        maxRangeLength?: number;
        showPresets?: boolean;
        name?: string;
        id?: string;
        ariaLabel?: string;
    }>(),
    {
        modelValue: null,
        calendar: 'jalali',
        locale: undefined,
        weekStart: 6,
        min: '',
        max: '',
        placeholder: '',
        theme: 'auto',
        dir: 'ltr',
        size: 'md',
        disabled: false,
        readonly: false,
        clearable: false,
        mode: 'popover',
        showSwitcher: false,
        calendars: () => [],
        disableFuture: false,
        disablePast: false,
        disabledDates: () => [],
        isDateDisabled: undefined,
        showWeekends: false,
        weekendDays: () => [4, 5],
        showHolidays: false,
        holidays: undefined,
        holidayCountry: 'IR',
        numbering: 'auto',
        today: '',
        timeZone: 'Asia/Tehran',
        maxRangeLength: 0,
        showPresets: false,
        name: '',
        id: '',
        ariaLabel: '',
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: CalendarRange | null];
    'update:calendar': [value: CalendarType];
    change: [value: CalendarRange | null];
    clear: [];
    open: [];
    close: [];
}>();

const rootRef = ref<HTMLElement | null>(null);
const triggerRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<InstanceType<typeof CalendarPanel> | null>(null);
const open = ref(false);
const { placement } = usePopoverPlacement(rootRef, open);
let committedRange: CalendarRange | null = props.modelValue ? { ...props.modelValue } : null;

const activeCalendar = ref<CalendarType>(props.calendar);
const todayValue = ref(props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone));
const draft = ref<CalendarRange>({
    start: props.modelValue?.start ?? '',
    end: props.modelValue?.end ?? '',
});
const hover = ref('');
const view = ref({ year: 1400, month: 1 });

const locale = computed(() => resolveLocale(activeCalendar.value, props.locale));
const dir = computed(() => (props.dir === 'auto' ? locale.value.dir : props.dir));
const isRtl = computed(() => dir.value === 'rtl');

const minISO = computed(() => (parseISODate(props.min) ? props.min : ''));
const maxISO = computed(() => (parseISODate(props.max) ? props.max : ''));

const holidayDataset = computed<HolidayDataset | null>(() => {
    if (props.holidays === null) return null;
    if (props.holidays) return getHolidayDataset(props.holidays);

    return getHolidayDataset(props.holidayCountry);
});

const switcherCalendars = computed<readonly CalendarType[]>(() => {
    if (!props.showSwitcher) return [];

    return props.calendars.length > 1 ? props.calendars : CALENDAR_TYPES;
});

const hasValue = computed(() => !!draft.value.start);
const locked = computed(() => props.disabled || props.readonly);

const showClear = computed(
    () => props.clearable && hasValue.value && !locked.value,
);

const displayValue = computed(() => {
    if (!draft.value.start) return '';

    const options = {
        calendar: activeCalendar.value,
        locale: props.locale,
        style: 'short' as const,
        numbering: props.numbering,
    };

    if (!draft.value.end) {
        return `${formatDate(draft.value.start, options)} – …`;
    }

    return formatDateRange(draft.value.start, draft.value.end, options);
});

const presets = computed<DatePreset[]>(() =>
    props.showPresets ? ['today', 'week', 'month', 'year'] : [],
);

function presetLabel(preset: DatePreset): string {
    const ui = locale.value.ui;

    return {
        today: ui.today,
        week: ui.thisWeek,
        month: ui.thisMonth,
        year: ui.thisYear,
    }[preset];
}

function currentToday(): string {
    return props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone);
}

function anchorView() {
    const iso = draft.value.start || todayValue.value;
    const parts = calendarParts(iso, activeCalendar.value);

    view.value = parts
        ? { year: parts.year, month: parts.month }
        : { year: 1400, month: 1 };
}

function emitValue(value: CalendarRange | null) {
    emit('update:modelValue', value);
    emit('change', value);
}

function openPicker() {
    if (locked.value) return;

    todayValue.value = currentToday();
    committedRange = props.modelValue ? { ...props.modelValue } : null;
    anchorView();
    hover.value = '';
    open.value = true;
    emit('open');

    nextTick(() => panelRef.value?.resetFocus());
}

function closePicker({ focus = false, restore = true }: { focus?: boolean; restore?: boolean } = {}) {
    if (!open.value) return;

    if (restore && draft.value.start && !draft.value.end) {
        draft.value = committedRange
            ? { ...committedRange }
            : { start: '', end: '' };
        emitValue(committedRange ? { ...committedRange } : null);
    }

    open.value = false;
    emit('close');

    if (focus) triggerRef.value?.focus();
}

function togglePicker() {
    if (open.value) {
        closePicker();
    } else {
        openPicker();
    }
}

function applyRange(start: string, end: string) {
    const range = normalizeRange(start, end);
    if (!range) return;

    draft.value = range;
    committedRange = { ...range };
    hover.value = '';
    emitValue(range);
    closePicker({ focus: true, restore: false });
}

function handleSelect(iso: string) {
    if (locked.value) return;

    if (!draft.value.start || draft.value.end) {
        draft.value = { start: iso, end: '' };
        hover.value = '';
        emitValue({ start: iso, end: '' });
        nextTick(() => panelRef.value?.resetFocus());
        return;
    }

    let end = iso;

    if (props.maxRangeLength > 0) {
        const diff = diffDays(draft.value.start, end) ?? 0;

        if (Math.abs(diff) + 1 > props.maxRangeLength) {
            const direction = diff < 0 ? -1 : 1;
            end = addDaysISO(draft.value.start, direction * (props.maxRangeLength - 1));
        }
    }

    applyRange(draft.value.start, end);
}

function isBlocked(iso: string): boolean {
    if (!iso) return true;
    if (props.disabledDates.includes(iso)) return true;
    if (props.isDateDisabled?.(iso)) return true;

    return false;
}

function nearestOpen(iso: string, direction: number): string {
    let cursor = iso;

    for (let attempt = 0; attempt < 400 && cursor; attempt += 1) {
        if (!isBlocked(cursor)) return cursor;
        cursor = addDaysISO(cursor, direction);
    }

    return '';
}

function selectPreset(preset: DatePreset) {
    if (locked.value) return;

    const range = boundsForPreset(preset, {
        calendar: activeCalendar.value,
        weekStart: Number(props.weekStart),
        today: todayValue.value,
    });

    let min = minISO.value;
    let max = maxISO.value;

    if (props.disablePast && todayValue.value > min) {
        min = todayValue.value;
    }

    if (props.disableFuture && (!max || todayValue.value < max)) {
        max = todayValue.value;
    }

    const start = nearestOpen(clampISO(range.start, min, max), 1);
    const end = nearestOpen(clampISO(range.end, min, max), -1);

    if (!start || !end || start > end) return;

    applyRange(start, end);
}

function clear() {
    if (locked.value) return;

    draft.value = { start: '', end: '' };
    committedRange = null;
    hover.value = '';
    emitValue(null);
    emit('clear');
    closePicker({ focus: true, restore: false });
}

function switchCalendar(calendar: CalendarType) {
    activeCalendar.value = calendar;
    emit('update:calendar', calendar);
    anchorView();
    nextTick(() => panelRef.value?.resetFocus());
}

function onDocumentPointerDown(event: PointerEvent) {
    if (!rootRef.value?.contains(event.target as Node)) {
        closePicker();
    }
}

function onDocumentKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;

    closePicker({ focus: true });
}

function addDocumentListeners() {
    if (typeof document === 'undefined') return;
    document.addEventListener('pointerdown', onDocumentPointerDown);
    document.addEventListener('keydown', onDocumentKeydown);
}

function removeDocumentListeners() {
    if (typeof document === 'undefined') return;
    document.removeEventListener('pointerdown', onDocumentPointerDown);
    document.removeEventListener('keydown', onDocumentKeydown);
}

watch(
    () => props.calendar,
    (value) => {
        if (value === activeCalendar.value) return;

        activeCalendar.value = value;
        anchorView();
    },
);

watch(
    () => props.modelValue,
    (value) => {
        const start = value?.start ?? '';
        const end = value?.end ?? '';
        // Our own emits come back unchanged; only an outside change differs.
        const external = start !== draft.value.start || end !== draft.value.end;

        draft.value = { start, end };

        if (open.value || (props.mode === 'inline' && external)) anchorView();
    },
    { deep: true },
);

watch(open, (isOpen) => {
    if (props.mode !== 'popover') return;

    if (isOpen) {
        addDocumentListeners();
    } else {
        removeDocumentListeners();
    }
});

onBeforeUnmount(removeDocumentListeners);

anchorView();

defineExpose({ open: openPicker, close: closePicker, toggle: togglePicker });
</script>

<template>
    <div
        v-bind="$attrs"
        ref="rootRef"
        class="jhg"
        :class="[`jhg--${size}`, { 'jhg--inline': mode === 'inline' }]"
        :data-theme="theme === 'auto' ? undefined : theme"
    >
        <div v-if="mode !== 'inline'" class="jhg-field">
            <button
                :id="id || undefined"
                ref="triggerRef"
                type="button"
                class="jhg-control jhg-trigger"
                :disabled="disabled"
                :aria-label="ariaLabel || locale.ui.selectRange"
                aria-haspopup="dialog"
                :aria-expanded="open ? 'true' : 'false'"
                @click="togglePicker"
            >
                <span class="jhg-value" dir="auto" :class="{ 'jhg-placeholder': !displayValue }">
                    {{ displayValue || placeholder || locale.ui.selectRange }}
                </span>
                <svg
                    v-if="!showClear"
                    class="jhg-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.75"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
            </button>

            <button
                v-if="showClear"
                type="button"
                class="jhg-clear"
                :aria-label="locale.ui.clear"
                @click.stop="clear"
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    aria-hidden="true"
                >
                    <path d="M18 6 6 18M6 6l12 12" />
                </svg>
            </button>
        </div>

        <template v-if="name">
            <input type="hidden" :name="`${name}[start]`" :value="draft.start" />
            <input type="hidden" :name="`${name}[end]`" :value="draft.end" />
        </template>

        <PickerSurface
            :mode="mode"
            :open="mode === 'inline' ? true : open"
            :placement="placement"
            :theme="theme"
            :dir="isRtl ? 'rtl' : 'ltr'"
            :label="ariaLabel || locale.ui.selectRange"
            :close-label="locale.ui.close"
            @close="closePicker({ focus: true })"
        >
            <CalendarPanel
                ref="panelRef"
                :calendar="activeCalendar"
                :locale="locale"
                :week-start="weekStart"
                mode="range"
                :start="draft.start"
                :end="draft.end"
                :hover="hover"
                :view-year="view.year"
                :view-month="view.month"
                :min="minISO"
                :max="maxISO"
                :disable-future="disableFuture"
                :disable-past="disablePast"
                :disabled-dates="disabledDates"
                :is-date-disabled="isDateDisabled"
                :show-weekends="showWeekends"
                :weekend-days="weekendDays"
                :show-holidays="showHolidays"
                :holidays="holidayDataset"
                :calendars="switcherCalendars"
                :max-range-length="maxRangeLength"
                :numbering="numbering"
                :today="todayValue"
                :dir="isRtl ? 'rtl' : 'ltr'"
                @update:view="view = $event"
                @update:calendar="switchCalendar"
                @select="handleSelect"
                @hover="hover = $event ?? ''"
            />

            <div v-if="presets.length || (clearable && hasValue)" class="jhg-footer">
                <div class="jhg-footer-row">
                    <div class="jhg-presets">
                        <button
                            v-for="preset in presets"
                            :key="preset"
                            type="button"
                            class="jhg-link"
                            :disabled="locked"
                            @click="selectPreset(preset)"
                        >
                            {{ presetLabel(preset) }}
                        </button>
                    </div>

                    <span class="jhg-footer-spacer" />

                    <button
                        v-if="clearable && hasValue"
                        type="button"
                        class="jhg-link"
                        :disabled="locked"
                        @click="clear"
                    >
                        {{ locale.ui.clear }}
                    </button>
                </div>
            </div>
        </PickerSurface>
    </div>
</template>
