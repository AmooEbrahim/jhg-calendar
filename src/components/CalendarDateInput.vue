<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import CalendarPanel from './CalendarPanel.vue';
import PickerSurface from './PickerSurface.vue';
import { usePopoverPlacement } from '../composables/usePopoverPlacement';
import {
    CALENDAR_TYPES,
    calendarParts,
    formatDate,
    formatTimeValue,
    getHolidayDataset,
    localizeDigits,
    parseISODate,
    resolveDigitSet,
    resolveLocale,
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
        /** Gregorian ISO date (`YYYY-MM-DD`); never Jalali/Hijri. */
        modelValue?: string;
        calendar?: CalendarType;
        /** Locale code (`en`, `fa`, `ar`) or a partial locale override. */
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
        time: '',
        withTime: false,
        minuteStep: 5,
        name: '',
        id: '',
        ariaLabel: '',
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
const triggerRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<InstanceType<typeof CalendarPanel> | null>(null);
const open = ref(false);
const { placement } = usePopoverPlacement(rootRef, open);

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
    if (!props.modelValue) return '';

    const date = formatDate(props.modelValue, {
        calendar: activeCalendar.value,
        locale: props.locale,
        style: 'numeric',
        numbering: props.numbering,
    });

    if (!props.withTime || !props.time) return date;

    return `${date} ${formatTimeValue(props.time, {
        calendar: activeCalendar.value,
        locale: props.locale,
        numbering: props.numbering,
    })}`;
});

const selectedTime = computed(() => {
    const match = /^(\d{2}):(\d{2})$/.exec(props.time ?? '');
    if (!match) return { hour: 0, minute: 0 };

    return { hour: Number(match[1]), minute: Number(match[2]) };
});

const hourOptions = computed(() => Array.from({ length: 24 }, (_, index) => index));
const minuteOptions = computed(() => {
    const step = Math.max(1, Math.min(60, Math.trunc(props.minuteStep)));

    return Array.from({ length: Math.ceil(60 / step) }, (_, index) => index * step);
});

function currentToday(): string {
    return props.today && parseISODate(props.today) ? props.today : todayISO(props.timeZone);
}

function anchorView() {
    const iso = props.modelValue || todayValue.value;
    const parts = calendarParts(iso, activeCalendar.value);

    view.value = parts
        ? { year: parts.year, month: parts.month }
        : { year: 1400, month: 1 };
}

function openPicker() {
    if (locked.value) return;

    todayValue.value = currentToday();
    anchorView();
    open.value = true;
    emit('open');

    nextTick(() => panelRef.value?.resetFocus());
}

function closePicker({ focus = false }: { focus?: boolean } = {}) {
    if (!open.value) return;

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

function handleSelect(iso: string) {
    if (locked.value) return;

    emit('update:modelValue', iso);
    emit('change', iso);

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

    emit('update:modelValue', '');
    emit('change', '');
    emit('clear');
    closePicker({ focus: true });
}

function switchCalendar(calendar: CalendarType) {
    activeCalendar.value = calendar;
    emit('update:calendar', calendar);
    anchorView();
    nextTick(() => panelRef.value?.resetFocus());
}

function setTime(hour: number, minute: number) {
    if (locked.value) return;

    const value = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    emit('update:time', value);
}

function onHourChange(event: Event) {
    setTime(Number((event.target as HTMLSelectElement).value), selectedTime.value.minute);
}

function onMinuteChange(event: Event) {
    setTime(selectedTime.value.hour, Number((event.target as HTMLSelectElement).value));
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
    () => {
        // An inline calendar is always visible, so it follows the value too.
        if (open.value || props.mode === 'inline') anchorView();
    },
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
                :aria-label="ariaLabel || locale.ui.selectDate"
                aria-haspopup="dialog"
                :aria-expanded="open ? 'true' : 'false'"
                @click="togglePicker"
            >
                <span class="jhg-value" dir="auto" :class="{ 'jhg-placeholder': !displayValue }">
                    {{ displayValue || placeholder || locale.ui.selectDate }}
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

        <input v-if="name" type="hidden" :name="name" :value="modelValue" />

        <PickerSurface
            :mode="mode"
            :open="mode === 'inline' ? true : open"
            :placement="placement"
            :theme="theme"
            :dir="isRtl ? 'rtl' : 'ltr'"
            :label="ariaLabel || locale.ui.selectDate"
            :close-label="locale.ui.close"
            @close="closePicker({ focus: true })"
        >
            <CalendarPanel
                ref="panelRef"
                :calendar="activeCalendar"
                :locale="locale"
                :week-start="weekStart"
                mode="single"
                :start="modelValue"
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
                <div v-if="withTime" class="jhg-footer-row">
                    <div class="jhg-time">
                        <label class="jhg-time-field">
                            <span>{{ locale.ui.hour }}</span>
                            <select :value="selectedTime.hour" :disabled="locked" @change="onHourChange">
                                <option v-for="hour in hourOptions" :key="hour" :value="hour">
                                    {{ localizeDigits(String(hour).padStart(2, '0'), digits) }}
                                </option>
                            </select>
                        </label>
                        <label class="jhg-time-field">
                            <span>{{ locale.ui.minute }}</span>
                            <select :value="selectedTime.minute" :disabled="locked" @change="onMinuteChange">
                                <option
                                    v-for="minute in minuteOptions"
                                    :key="minute"
                                    :value="minute"
                                >
                                    {{ localizeDigits(String(minute).padStart(2, '0'), digits) }}
                                </option>
                            </select>
                        </label>
                    </div>
                </div>

                <div class="jhg-footer-row">
                    <button
                        v-if="clearable && modelValue"
                        :disabled="locked"
                        type="button"
                        class="jhg-link"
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
                        v-if="withTime"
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
