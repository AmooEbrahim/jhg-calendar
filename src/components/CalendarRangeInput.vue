<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import CalendarPanel from './CalendarPanel.vue';
import PickerField from './PickerField.vue';
import PickerSurface from './PickerSurface.vue';
import { usePicker, type PickerTheme } from '../composables/usePicker';
import { usePopoverPosition } from '../composables/usePopoverPosition';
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
    localizeDigits,
    rangeLength,
    resolveDigitSet,
    splitDateTime,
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
        /** `class` follows a `.dark` ancestor instead of the OS. */
        theme?: PickerTheme;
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
        /** Show the field as having an error. */
        invalid?: boolean;
        /** Render the popover in `<body>`, so no ancestor can clip it. */
        teleport?: boolean;
        /** Extra classes for the modal dialog. */
        modalClass?: string | string[] | Record<string, boolean>;
        /** Animate opening and closing. */
        animated?: boolean;
        /** Show the start and end of the selection above the calendar. */
        showSummary?: boolean;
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
        dir: 'auto',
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
        invalid: false,
        teleport: false,
        modalClass: undefined,
        animated: true,
        showSummary: true,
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
const fieldRef = ref<InstanceType<typeof PickerField> | null>(null);
const surfaceRef = ref<InstanceType<typeof PickerSurface> | null>(null);
const panelRef = ref<InstanceType<typeof CalendarPanel> | null>(null);
let committedRange: CalendarRange | null = props.modelValue ? { ...props.modelValue } : null;

const activeCalendar = ref<CalendarType>(props.calendar);
const todayValue = ref(props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone));
/** A time part in the value is tolerated and ignored. */
function dateOf(value: string | undefined): string {
    return splitDateTime(value)?.date ?? '';
}

const draft = ref<CalendarRange>({
    start: dateOf(props.modelValue?.start),
    end: dateOf(props.modelValue?.end),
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

const anchorElement = () => fieldRef.value?.element ?? null;
const surfaceElement = () => surfaceRef.value?.element() ?? null;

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

function handleOpen() {
    todayValue.value = currentToday();
    committedRange = props.modelValue ? { ...props.modelValue } : null;
    anchorView();
    hover.value = '';
    emit('open');

    nextTick(() => panelRef.value?.resetFocus());
}

/** Closing halfway through a selection restores the previous range. */
function handleClose() {
    if (draft.value.start && !draft.value.end && !locked.value) {
        draft.value = {
            start: dateOf(committedRange?.start),
            end: dateOf(committedRange?.end),
        };
        emitValue(committedRange ? { ...committedRange } : null);
    }

    hover.value = '';
    emit('close');
}

function applyRange(start: string, end: string) {
    const range = normalizeRange(start, end);
    if (!range) return;

    draft.value = range;
    committedRange = { ...range };
    hover.value = '';
    emitValue(range);
    closePicker({ focus: true });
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

/** A preset clipped to what is selectable, or `null` when nothing is. */
function presetRange(preset: DatePreset): CalendarRange | null {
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

    return start && end && start <= end ? { start, end } : null;
}

function selectPreset(preset: DatePreset) {
    if (locked.value) return;

    const range = presetRange(preset);
    if (range) applyRange(range.start, range.end);
}

function isActivePreset(preset: DatePreset): boolean {
    const range = presetRange(preset);
    return !!range && range.start === draft.value.start && range.end === draft.value.end;
}

/** End shown by the summary: the chosen one, or the one under the pointer. */
const summaryRange = computed(() => {
    const { start, end } = draft.value;
    if (!start || end) return { start, end, preview: false };
    if (!hover.value) return { start, end: '', preview: false };

    return { ...normalizeRange(start, hover.value)!, preview: true };
});

const summaryItems = computed(() => {
    const { start, end, preview } = summaryRange.value;
    const format = (iso: string) =>
        iso
            ? formatDate(iso, {
                  calendar: activeCalendar.value,
                  locale: props.locale,
                  numbering: props.numbering,
                  // Full English month names do not fit half the popover.
                  style: locale.value.code === 'en' ? 'short' : 'long',
              })
            : '—';
    const pickingEnd = !!draft.value.start && !draft.value.end;

    return [
        { key: 'start', label: locale.value.ui.startDate, text: format(start), active: !draft.value.start, preview: false },
        { key: 'end', label: locale.value.ui.endDate, text: format(end), active: pickingEnd, preview },
    ];
});

const dayCountLabel = computed(() => {
    const { start, end } = summaryRange.value;
    const count = rangeLength({ start, end });
    if (!count) return '';

    const digits = resolveDigitSet(locale.value, props.numbering);
    const template = count === 1 ? locale.value.ui.dayCountOne : locale.value.ui.dayCount;
    return template.replace('{count}', localizeDigits(count, digits));
});

function clear() {
    if (locked.value) return;

    draft.value = { start: '', end: '' };
    committedRange = null;
    hover.value = '';
    emitValue(null);
    emit('clear');

    // The clear button disappears with the value: keep focus on the field.
    if (open.value) closePicker({ focus: true });
    else returnFocus();
}

function switchCalendar(calendar: CalendarType) {
    activeCalendar.value = calendar;
    emit('update:calendar', calendar);
    anchorView();
    nextTick(() => panelRef.value?.resetFocus());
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
        const start = dateOf(value?.start);
        const end = dateOf(value?.end);
        // Our own emits come back unchanged; only an outside change differs.
        const external = start !== draft.value.start || end !== draft.value.end;

        draft.value = { start, end };

        if (open.value || (props.mode === 'inline' && external)) anchorView();
    },
    { deep: true },
);

const {
    open,
    openPicker,
    closePicker,
    togglePicker,
    returnFocus,
    onEscape,
    onFocusOut,
    rootTheme,
    surfaceTheme,
} = usePicker({
    props,
    rootRef,
    anchor: anchorElement,
    surface: surfaceElement,
    locked: () => locked.value,
    onOpen: handleOpen,
    onClose: handleClose,
});

const { placement, style: popoverStyle } = usePopoverPosition({
    open,
    root: () => rootRef.value,
    // A custom trigger may be narrower than its wrapper.
    reference: () => {
        const anchor = anchorElement();
        return anchor?.classList.contains('jhg-anchor') ? (anchor.firstElementChild ?? anchor) : anchor;
    },
    surface: surfaceElement,
    teleport: () => props.teleport,
    rtl: () => isRtl.value,
    theme: () => surfaceTheme.value,
});

anchorView();

defineExpose({ open: openPicker, close: closePicker, toggle: togglePicker });
</script>

<template>
    <div
        v-bind="$attrs"
        ref="rootRef"
        class="jhg"
        :class="[`jhg--${size}`, { 'jhg--inline': mode === 'inline' }]"
        :data-theme="rootTheme"
        :data-jhg-invalid="invalid ? 'true' : undefined"
        @keydown="onEscape"
        @focusout="onFocusOut"
    >
        <PickerField
            v-if="mode !== 'inline'"
            :id="id"
            ref="fieldRef"
            :label="ariaLabel || locale.ui.selectRange"
            :value="displayValue"
            :placeholder="placeholder || locale.ui.selectRange"
            :disabled="disabled"
            :invalid="invalid"
            :open="open"
            :show-clear="showClear"
            :clear-label="locale.ui.clear"
            @toggle="togglePicker"
            @clear="clear"
        >
            <template v-if="$slots.trigger" #trigger>
                <slot
                    name="trigger"
                    :open="openPicker"
                    :close="() => closePicker()"
                    :toggle="togglePicker"
                    :clear="clear"
                    :is-open="open"
                    :display-value="displayValue"
                    :disabled="disabled"
                    :readonly="readonly"
                    :invalid="invalid"
                />
            </template>
        </PickerField>

        <template v-if="name">
            <input type="hidden" :name="`${name}[start]`" :value="draft.start" />
            <input type="hidden" :name="`${name}[end]`" :value="draft.end" />
        </template>

        <PickerSurface
            ref="surfaceRef"
            @focusout="onFocusOut"
            :mode="mode"
            :open="mode === 'inline' ? true : open"
            :placement="placement"
            :popover-style="popoverStyle"
            :theme="surfaceTheme"
            :size="size"
            :teleport="teleport"
            :animated="animated"
            :modal-class="modalClass"
            :dir="isRtl ? 'rtl' : 'ltr'"
            :label="ariaLabel || locale.ui.selectRange"
            :close-label="locale.ui.close"
            @close="closePicker({ focus: true })"
        >
            <div v-if="showSummary" class="jhg-summary">
                <div
                    v-for="item in summaryItems"
                    :key="item.key"
                    class="jhg-summary-item"
                    :data-jhg-summary="item.key"
                    :data-jhg-active="item.active ? 'true' : undefined"
                    :data-jhg-preview="item.preview ? 'true' : undefined"
                >
                    <span class="jhg-summary-label">{{ item.label }}</span>
                    <span class="jhg-summary-value">{{ item.text }}</span>
                </div>
            </div>

            <CalendarPanel
                ref="panelRef"
                :disabled="disabled"
                :readonly="readonly"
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

            <div v-if="presets.length || dayCountLabel || (clearable && hasValue)" class="jhg-footer">
                <div v-if="presets.length" class="jhg-presets">
                    <button
                        v-for="preset in presets"
                        :key="preset"
                        type="button"
                        class="jhg-chip"
                        :data-jhg-preset="preset"
                        :aria-pressed="isActivePreset(preset) ? 'true' : 'false'"
                        :disabled="locked"
                        @click="selectPreset(preset)"
                    >
                        {{ presetLabel(preset) }}
                    </button>
                </div>

                <div v-if="dayCountLabel || (clearable && hasValue)" class="jhg-footer-row">
                    <span class="jhg-day-count" aria-live="polite">{{ dayCountLabel }}</span>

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
