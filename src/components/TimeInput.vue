<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
    localizeDigits,
    toLatinDigits,
    type CalendarLocaleUi,
    type DigitSet,
} from '../core/index';
import { snapMinute } from '../composables/snapMinute';

defineOptions({ name: 'TimeInput' });

const props = defineProps<{
    /** 24-hour `HH:mm`, or `''`. */
    modelValue: string;
    hourFormat: 12 | 24;
    /** Increment of the steppers; typed minutes snap to it only when it is set. */
    minuteStep?: number;
    digits: DigitSet;
    labels: CalendarLocaleUi;
    disabled?: boolean;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: string]; submit: [] }>();

type Part = 'hour' | 'minute';
interface Time {
    hour: number;
    minute: number;
}

function parse(value: string): Time | null {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    if (!match) return null;

    const time = { hour: Number(match[1]), minute: Number(match[2]) };
    return time.hour < 24 && time.minute < 60 ? time : null;
}

// A local copy, so two edits in one tick build on each other.
const time = ref<Time | null>(parse(props.modelValue));
const draft = ref<{ part: Part; text: string } | null>(null);
const emptyPeriodPm = ref(false);
const minuteRef = ref<HTMLInputElement | null>(null);

watch(
    () => props.modelValue,
    (value) => {
        time.value = parse(value);
    },
);

const twelve = computed(() => props.hourFormat === 12);
const pm = computed(() => (time.value ? time.value.hour >= 12 : emptyPeriodPm.value));

const step = computed(() => {
    const value = Math.trunc(Number(props.minuteStep ?? 5));
    return value >= 1 && value <= 60 ? value : 5;
});

const pad = (value: number) => String(value).padStart(2, '0');

function numberOf(part: Part): number | null {
    if (!time.value) return null;
    if (part === 'minute') return time.value.minute;
    return twelve.value ? time.value.hour % 12 || 12 : time.value.hour;
}

function shown(part: Part): string {
    if (draft.value?.part === part) return localizeDigits(draft.value.text, props.digits);

    const value = numberOf(part);
    return value === null ? '' : localizeDigits(pad(value), props.digits);
}

function limits(part: Part): [number, number] {
    if (part === 'minute') return [0, 59];
    return twelve.value ? [1, 12] : [0, 23];
}

function update(next: Partial<Time>) {
    if (props.disabled) return;

    const merged = { hour: 0, minute: 0, ...time.value, ...next };
    if (!time.value && next.hour === undefined && twelve.value && pm.value) merged.hour = 12;

    const value = `${pad(merged.hour)}:${pad(merged.minute)}`;
    const changed = !time.value || value !== `${pad(time.value.hour)}:${pad(time.value.minute)}`;

    time.value = merged;
    if (changed) emit('update:modelValue', value);
}

function setPart(part: Part, value: number) {
    if (part === 'minute') {
        update({ minute: value });
    } else {
        update({ hour: twelve.value ? (value % 12) + (pm.value ? 12 : 0) : value });
    }
}

/** Apply whatever has been typed so far. */
function commit() {
    const pending = draft.value;
    if (!pending) return;
    draft.value = null;

    if (!pending.text) return;

    const [min, max] = limits(pending.part);
    let value = Number(pending.text);
    if (value < min || value > max) return;

    if (pending.part === 'minute' && props.minuteStep !== undefined && value !== time.value?.minute) {
        value = snapMinute(value, step.value);
    }

    setPart(pending.part, value);
}

/** Move on to the minutes with their digits selected. */
function focusMinute() {
    const input = minuteRef.value;
    if (!input) return;

    // Write the value now: a later render would drop the selection.
    input.value = shown('minute');
    input.focus();
    input.select();
}

function onInput(part: Part, event: Event) {
    const input = event.target as HTMLInputElement;
    const [, max] = limits(part);
    let text = toLatinDigits(input.value).replace(/\D/g, '').slice(-2);
    if (Number(text) > max) text = text.slice(-1);

    draft.value = { part, text };
    input.value = localizeDigits(text, props.digits);

    // Done once no further digit could fit.
    if (text.length === 2 || (text.length === 1 && Number(text) * 10 > max)) {
        commit();
        if (part === 'hour') {
            focusMinute();
        } else {
            // Selected again, so the next digit starts a new entry.
            input.value = shown(part);
            input.select();
        }
    }
}

function nudge(part: Part, direction: 1 | -1) {
    commit();

    const current = numberOf(part);

    if (part === 'hour') {
        const [min, max] = limits(part);
        const span = max - min + 1;
        const next =
            current === null
                ? direction > 0 ? min : max
                : ((current - min + direction + span) % span) + min;
        setPart(part, next);
        return;
    }

    const last = Math.floor(59 / step.value) * step.value;
    let next: number;

    if (current === null) {
        next = direction > 0 ? 0 : last;
    } else if (direction > 0) {
        next = (Math.floor(current / step.value) + 1) * step.value;
        if (next > 59) next = 0;
    } else {
        next = (Math.ceil(current / step.value) - 1) * step.value;
        if (next < 0) next = last;
    }

    setPart(part, next);
}

function onKeydown(part: Part, event: KeyboardEvent) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        nudge(part, event.key === 'ArrowUp' ? 1 : -1);
    } else if (event.key === 'Enter') {
        // Never submit a surrounding form.
        event.preventDefault();
        commit();
        emit('submit');
    } else if (event.key === ':' && part === 'hour') {
        event.preventDefault();
        commit();
        focusMinute();
    }
}

function setPeriod(value: boolean) {
    if (props.disabled) return;
    commit();
    emptyPeriodPm.value = value;
    if (time.value) update({ hour: (time.value.hour % 12) + (value ? 12 : 0) });
}

function select(event: Event) {
    (event.target as HTMLInputElement).select();
}

const parts: Part[] = ['hour', 'minute'];

defineExpose({ commit });
</script>

<template>
    <!-- Clock digits read left to right in every language. -->
    <div class="jhg-time" dir="ltr" role="group" :aria-label="labels.time">
        <template v-for="part in parts" :key="part">
            <span v-if="part === 'minute'" class="jhg-time-colon" aria-hidden="true">:</span>

            <div class="jhg-time-unit">
                <button
                    type="button"
                    class="jhg-time-step"
                    tabindex="-1"
                    :disabled="disabled"
                    :aria-label="`${labels.increase} ${labels[part]}`"
                    @mousedown.prevent
                    @click="nudge(part, 1)"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6 15l6-6 6 6" />
                    </svg>
                </button>

                <input
                    :ref="(el) => { if (part === 'minute') minuteRef = el as HTMLInputElement | null }"
                    class="jhg-time-input"
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    role="spinbutton"
                    placeholder="--"
                    :data-jhg-time="part"
                    :value="shown(part)"
                    :disabled="disabled"
                    :aria-label="labels[part]"
                    :aria-valuemin="limits(part)[0]"
                    :aria-valuemax="limits(part)[1]"
                    :aria-valuenow="numberOf(part) ?? undefined"
                    @focus="select"
                    @click="select"
                    @mouseup.prevent
                    @input="onInput(part, $event)"
                    @keydown="onKeydown(part, $event)"
                    @blur="commit"
                />

                <button
                    type="button"
                    class="jhg-time-step"
                    tabindex="-1"
                    :disabled="disabled"
                    :aria-label="`${labels.decrease} ${labels[part]}`"
                    @mousedown.prevent
                    @click="nudge(part, -1)"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M6 9l6 6 6-6" />
                    </svg>
                </button>
            </div>
        </template>

        <div v-if="twelve" class="jhg-period">
            <button
                v-for="option in [false, true]"
                :key="String(option)"
                type="button"
                class="jhg-period-button"
                :data-jhg-period="option ? 'pm' : 'am'"
                :aria-pressed="pm === option ? 'true' : 'false'"
                :disabled="disabled"
                @click="setPeriod(option)"
            >
                {{ option ? labels.pm : labels.am }}
            </button>
        </div>
    </div>
</template>
