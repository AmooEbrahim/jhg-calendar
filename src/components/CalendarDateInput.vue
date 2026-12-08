<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import CalendarPanel from './CalendarPanel.vue';
import PickerField from './PickerField.vue';
import PickerSurface from './PickerSurface.vue';
import TimeInput from './TimeInput.vue';
import { usePicker, type PickerTheme } from '../composables/usePicker';
import { usePopoverPosition } from '../composables/usePopoverPosition';
import { snapMinute } from '../composables/snapMinute';
import {
    CALENDAR_TYPES,
    calendarParts,
    formatDate,
    formatTimeValue,
    getHolidayDataset,
    formatTimeInZone,
    parseISODate,
    resolveDigitSet,
    resolveLocale,
    splitDateTime,
    todayISO,
    type CalendarType,
    type HolidayDataset,
    type LocaleInput,
    type NumberingSystem,
} from '../core/index';
import '../styles/calendar.css';

defineOptions({ name: 'CalendarDateInput', inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** Gregorian `YYYY-MM-DD` (a time part is tolerated); never Jalali/Hijri. */
        modelValue?: string;
        calendar?: CalendarType;
        /** Locale code (`en`, `fa`, `ar`) or a partial locale override. */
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
        /** Pin "today" for deterministic tests; defaults to the current date. */
        today?: string;
        timeZone?: string;
        /** Optional `HH:mm` time shown next to the date. */
        time?: string;
        withTime?: boolean;
        minuteStep?: number;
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
        /** 12 or 24 hour clock. The value itself is always 24-hour. */
        hourFormat?: 12 | 24 | '12' | '24';
        /** With `with-time`: read and emit `YYYY-MM-DD HH:mm` through `v-model`. */
        combinedValue?: boolean;
    }>(),
    {
        modelValue: '',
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
        time: '',
        withTime: false,
        minuteStep: undefined,
        name: '',
        id: '',
        ariaLabel: '',
        invalid: false,
        teleport: false,
        modalClass: undefined,
        animated: true,
        hourFormat: 24,
        combinedValue: false,
    },
);

const emit = defineEmits<{
    'update:modelValue': [value: string];
    'update:calendar': [value: CalendarType];
    'update:time': [value: string];
    change: [value: string];
    clear: [];
    open: [];
    close: [];
}>();

const rootRef = ref<HTMLElement | null>(null);
const fieldRef = ref<InstanceType<typeof PickerField> | null>(null);
const surfaceRef = ref<InstanceType<typeof PickerSurface> | null>(null);
const panelRef = ref<InstanceType<typeof CalendarPanel> | null>(null);
const timeRef = ref<InstanceType<typeof TimeInput> | null>(null);

const activeCalendar = ref<CalendarType>(props.calendar);
const todayValue = ref(props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone));
const view = ref({ year: 1400, month: 1 });

const locale = computed(() => resolveLocale(activeCalendar.value, props.locale));
const dir = computed(() => (props.dir === 'auto' ? locale.value.dir : props.dir));
const digits = computed(() => resolveDigitSet(locale.value, props.numbering));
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

const locked = computed(() => props.disabled || props.readonly);

const anchorElement = () => fieldRef.value?.element ?? null;
const surfaceElement = () => surfaceRef.value?.element() ?? null;

const parsedValue = computed(() => splitDateTime(props.modelValue));
const selectedDate = computed(() => parsedValue.value?.date ?? '');
const combined = computed(() => props.withTime && props.combinedValue);
/** Combined mode: a time chosen before any day. */
const pendingTime = ref('');

const currentTime = computed(() => {
    if (!combined.value) return props.time;
    return parsedValue.value ? parsedValue.value.time || pendingTime.value : pendingTime.value;
});

const clockFormat = computed(() => (Number(props.hourFormat) === 12 ? 12 : 24));

const showClear = computed(
    () => props.clearable && !!props.modelValue && !locked.value,
);

const todayAllowed = computed(() => {
    const iso = todayValue.value;
    if (!parseISODate(iso)) return false;
    if (minISO.value && iso < minISO.value) return false;
    if (maxISO.value && iso > maxISO.value) return false;
    if (props.disabledDates.includes(iso)) return false;
    if (props.isDateDisabled?.(iso)) return false;

    return true;
});

const displayValue = computed(() => {
    if (!selectedDate.value) return '';

    const options = {
        calendar: activeCalendar.value,
        locale: props.locale,
        numbering: props.numbering,
    };
    const date = formatDate(selectedDate.value, { ...options, style: 'numeric' });

    if (!props.withTime || !currentTime.value) return date;

    return `${date} ${formatTimeValue(currentTime.value, { ...options, hourFormat: clockFormat.value })}`;
});

function currentToday(): string {
    return props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone);
}

function anchorView() {
    const iso = selectedDate.value || todayValue.value;
    const parts = calendarParts(iso, activeCalendar.value);

    view.value = parts
        ? { year: parts.year, month: parts.month }
        : { year: 1400, month: 1 };
}

function handleOpen() {
    todayValue.value = currentToday();
    anchorView();
    emit('open');

    nextTick(() => panelRef.value?.resetFocus());
}

function handleClose() {
    // Keep digits that were typed but not yet confirmed.
    timeRef.value?.commit();
    emit('close');
}

function emitValue(value: string) {
    emit('update:modelValue', value);
    emit('change', value);
}

/** Current wall-clock time, on the minute step when one is set. */
function nowTime(): string {
    const now = formatTimeInZone(new Date(), props.timeZone) || '00:00';
    if (props.minuteStep === undefined) return now;

    const [hour, minute] = now.split(':');
    const snapped = snapMinute(Number(minute), Number(props.minuteStep));
    return `${hour}:${String(snapped).padStart(2, '0')}`;
}

function handleSelect(iso: string) {
    if (locked.value) return;

    if (combined.value) {
        emitValue(`${iso} ${currentTime.value || nowTime()}`);
    } else {
        emitValue(iso);
    }

    if (!props.withTime) {
        closePicker({ focus: true });
    } else {
        nextTick(() => panelRef.value?.resetFocus());
    }
}

function selectToday() {
    handleSelect(todayValue.value);
}

function clear() {
    if (locked.value) return;

    pendingTime.value = '';
    emitValue('');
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

function setTime(time: string) {
    if (locked.value) return;

    if (!combined.value) {
        emit('update:time', time);
    } else if (selectedDate.value) {
        emitValue(`${selectedDate.value} ${time}`);
    } else {
        pendingTime.value = time;
    }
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
    () => {
        pendingTime.value = '';
        // An inline calendar is always visible, so it follows the value too.
        if (open.value || props.mode === 'inline') anchorView();
    },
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
            :label="ariaLabel || locale.ui.selectDate"
            :value="displayValue"
            :placeholder="placeholder || locale.ui.selectDate"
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

        <input v-if="name" type="hidden" :name="name" :value="combined ? modelValue : selectedDate" />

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
            :label="ariaLabel || locale.ui.selectDate"
            :close-label="locale.ui.close"
            @close="closePicker({ focus: true })"
        >
            <CalendarPanel
                ref="panelRef"
                :disabled="disabled"
                :readonly="readonly"
                :calendar="activeCalendar"
                :locale="locale"
                :week-start="weekStart"
                mode="single"
                :start="selectedDate"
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
                :numbering="numbering"
                :today="todayValue"
                :dir="isRtl ? 'rtl' : 'ltr'"
                @update:view="view = $event"
                @update:calendar="switchCalendar"
                @select="handleSelect"
            />

            <div class="jhg-footer">
                <div v-if="withTime" class="jhg-footer-row jhg-time-row">
                    <span class="jhg-time-label">{{ locale.ui.time }}</span>
                    <TimeInput
                        ref="timeRef"
                        :model-value="currentTime"
                        :hour-format="clockFormat"
                        :minute-step="minuteStep"
                        :digits="digits"
                        :labels="locale.ui"
                        :disabled="locked"
                        @update:model-value="setTime"
                        @submit="closePicker({ focus: true })"
                    />
                </div>

                <div class="jhg-footer-row">
                    <button
                        v-if="clearable && modelValue"
                        type="button"
                        class="jhg-link"
                        :disabled="locked"
                        @click="clear"
                    >
                        {{ locale.ui.clear }}
                    </button>

                    <span class="jhg-footer-spacer" />

                    <button
                        type="button"
                        class="jhg-link"
                        :disabled="!todayAllowed || locked"
                        @click="selectToday"
                    >
                        {{ locale.ui.today }}
                    </button>

                    <button
                        v-if="withTime && mode !== 'inline'"
                        type="button"
                        class="jhg-apply"
                        @click="closePicker({ focus: true })"
                    >
                        {{ locale.ui.apply }}
                    </button>
                </div>
            </div>
        </PickerSurface>
    </div>
</template>
