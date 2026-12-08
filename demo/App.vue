<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
    CalendarDateInput,
    CalendarRangeInput,
    CALENDAR_TYPES,
    formatDate,
    formatDateRange,
    getDateParts,
    rangeLength,
    todayISO,
    type CalendarRange,
    type CalendarType,
    type LocaleCode,
} from '@/index';

const today = todayISO('Asia/Tehran');

const calendar = ref<CalendarType>('jalali');
const locale = ref<'auto' | LocaleCode>('auto');
const theme = ref<'auto' | 'light' | 'dark' | 'class'>('light');
const htmlDark = ref(false);
watch(htmlDark, (on) => document.documentElement.classList.toggle('dark', on));
const shellTheme = computed(() => {
    if (theme.value !== 'class') return theme.value;
    return htmlDark.value ? 'dark' : 'light';
});

const hourFormat = ref<12 | 24>(24);
const dateTime = ref(`${today} 14:30`);
const animated = ref(true);
const teleport = ref(false);
const invalid = ref(false);
const dir = ref<'auto' | 'ltr' | 'rtl'>('auto');

const value = ref(today);
const disableFuture = ref(false);
const showHolidays = ref(true);
const holidayCountry = ref('IR');
const showWeekends = ref(true);
const showSwitcher = ref(true);

const range = ref<CalendarRange | null>(null);
const maxRangeLength = ref(0);
const showRangePresets = ref(true);

const modalValue = ref(today);
const inlineValue = ref(today);

const resolvedLocale = computed(() => (locale.value === 'auto' ? undefined : locale.value));

const summaries = computed(() =>
    CALENDAR_TYPES.map((name) => ({
        name,
        text: formatDate(value.value, {
            calendar: name,
            locale: locale.value === 'auto' ? undefined : locale.value,
            style: 'long',
            weekday: true,
        }),
        numeric: formatDate(value.value, {
            calendar: name,
            locale: locale.value === 'auto' ? undefined : locale.value,
            style: 'numeric',
        }),
        parts: getDateParts(value.value, name, resolvedLocale.value),
    })),
);

const rangeLabel = computed(() => {
    if (!range.value?.start) return 'No range selected';

    if (!range.value.end) {
        return `${formatDate(range.value.start, { calendar: calendar.value, locale: resolvedLocale.value })} – …`;
    }

    return formatDateRange(range.value.start, range.value.end, {
        calendar: calendar.value,
        locale: resolvedLocale.value,
        style: 'long',
    });
});

const rangeDays = computed(() => rangeLength(range.value));
</script>

<template>
    <div class="page" :dir="dir === 'rtl' ? 'rtl' : 'ltr'" :data-theme="shellTheme">
        <header class="hero">
            <p class="eyebrow">jhg-calendar</p>
            <h1>Three calendars, one stored date.</h1>
            <p class="lede">
                Gregorian, Jalali and Hijri pickers for Vue 3. The value is always a
                Gregorian ISO date — the other calendars are display projections.
            </p>
            <p class="links" dir="ltr">
                <code>npm install jhg-calendar</code>
                <a href="https://github.com/AmooEbrahim/jhg-calendar">GitHub</a>
                <a href="https://www.npmjs.com/package/jhg-calendar">npm</a>
            </p>
        </header>

        <section class="panel">
            <h2>Playground</h2>
            <div class="controls">
                <label>
                    <span>Calendar</span>
                    <select v-model="calendar">
                        <option v-for="name in CALENDAR_TYPES" :key="name" :value="name">
                            {{ name }}
                        </option>
                    </select>
                </label>

                <label>
                    <span>Locale</span>
                    <select v-model="locale">
                        <option value="auto">auto</option>
                        <option value="en">en</option>
                        <option value="fa">fa</option>
                        <option value="ar">ar</option>
                    </select>
                </label>

                <label>
                    <span>Holidays</span>
                    <select v-model="holidayCountry">
                        <option value="IR">Iran</option>
                        <option value="SA">Saudi Arabia</option>
                        <option value="AE">UAE</option>
                    </select>
                </label>

                <label>
                    <span>Theme</span>
                    <select v-model="theme">
                        <option value="auto">auto</option>
                        <option value="light">light</option>
                        <option value="dark">dark</option>
                        <option value="class">class</option>
                    </select>
                </label>

                <label>
                    <span>Direction</span>
                    <select v-model="dir">
                        <option value="auto">auto</option>
                        <option value="ltr">ltr</option>
                        <option value="rtl">rtl</option>
                    </select>
                </label>
            </div>

            <div class="switches">
                <label><input v-model="disableFuture" type="checkbox" /> disable future</label>
                <label><input v-model="showHolidays" type="checkbox" /> holidays</label>
                <label><input v-model="showWeekends" type="checkbox" /> weekends</label>
                <label><input v-model="showSwitcher" type="checkbox" /> calendar switcher</label>
                <label><input v-model="showRangePresets" type="checkbox" /> range presets</label>
                <label><input v-model="animated" type="checkbox" /> animated</label>
                <label><input v-model="teleport" type="checkbox" /> teleport popover</label>
                <label><input v-model="invalid" type="checkbox" /> invalid</label>
                <label v-if="theme === 'class'">
                    <input v-model="htmlDark" type="checkbox" /> .dark on &lt;html&gt;
                </label>
            </div>
        </section>

        <section class="panel">
            <h2>Single date</h2>

            <CalendarDateInput
                v-model="value"
                v-model:calendar="calendar"
                :locale="resolvedLocale"
                :dir="dir"
                :theme="theme"
                :animated="animated"
                :teleport="teleport"
                :invalid="invalid"
                :disable-future="disableFuture"
                :show-holidays="showHolidays"
                :holiday-country="holidayCountry"
                :show-weekends="showWeekends"
                :show-switcher="showSwitcher"
                clearable
                class="field"
            />

            <dl class="output">
                <div v-for="summary in summaries" :key="summary.name">
                    <dt>{{ summary.name }}</dt>
                    <dd dir="auto">
                        {{ summary.text }}
                        <code>{{ summary.numeric }}</code>
                    </dd>
                </div>
            </dl>
        </section>

        <section class="panel">
            <h2>Date and time</h2>

            <div class="row">
                <CalendarDateInput
                    v-model="dateTime"
                    with-time
                    combined-value
                    :hour-format="hourFormat"
                    :calendar="calendar"
                    :locale="resolvedLocale"
                    :dir="dir"
                    :theme="theme"
                    :animated="animated"
                    :teleport="teleport"
                    :invalid="invalid"
                    clearable
                    class="field grow"
                />

                <label class="inline-control">
                    <span>clock</span>
                    <select v-model="hourFormat">
                        <option :value="24">24 h</option>
                        <option :value="12">12 h</option>
                    </select>
                </label>
            </div>

            <p class="value-line muted" dir="ltr">{{ dateTime || "''" }}</p>
        </section>

        <section class="panel">
            <h2>Date range</h2>

            <div class="row">
                <CalendarRangeInput
                    v-model="range"
                    :calendar="calendar"
                    :locale="resolvedLocale"
                    :dir="dir"
                    :theme="theme"
                    :show-holidays="showHolidays"
                    :holiday-country="holidayCountry"
                    :show-weekends="showWeekends"
                    :max-range-length="maxRangeLength"
                    :show-presets="showRangePresets"
                    :animated="animated"
                    :teleport="teleport"
                    :invalid="invalid"
                    clearable
                    class="grow"
                />

                <label class="inline-control">
                    <span>max days</span>
                    <input v-model.number="maxRangeLength" type="number" min="0" max="366" />
                </label>
            </div>

            <p class="value-line" dir="auto">
                <strong>{{ rangeLabel }}</strong>
                <span v-if="rangeDays"> · {{ rangeDays }} days</span>
            </p>
            <p class="value-line muted">{{ range ?? 'null' }}</p>
        </section>

        <section class="panel">
            <h2>Modes</h2>
            <div class="modes">
                <div class="mode">
                    <span class="mode-label">Modal</span>
                    <CalendarDateInput
                        v-model="modalValue"
                        mode="modal"
                        :animated="animated"
                        :calendar="calendar"
                        :locale="resolvedLocale"
                        :dir="dir"
                        :theme="theme"
                        :show-holidays="showHolidays"
                        :holiday-country="holidayCountry"
                        :show-weekends="showWeekends"
                    />
                    <code>{{ modalValue }}</code>
                </div>

                <div class="mode">
                    <span class="mode-label">Inline</span>
                    <CalendarDateInput
                        v-model="inlineValue"
                        mode="inline"
                        :calendar="calendar"
                        :locale="resolvedLocale"
                        :dir="dir"
                        :theme="theme"
                        :show-holidays="showHolidays"
                        :holiday-country="holidayCountry"
                        :show-weekends="showWeekends"
                    />
                    <code>{{ inlineValue }}</code>
                </div>
            </div>
        </section>

        <footer class="foot">
            <span>Plain CSS · CSS variables · no Tailwind required</span>
            <span>{{ today }}</span>
        </footer>
    </div>
</template>

<style>
:root {
    color-scheme: light;
    font-family: 'Vazirmatn Variable', ui-sans-serif, system-ui, sans-serif;
}

* {
    box-sizing: border-box;
}

body {
    margin: 0;
    background: #f8fafc;
    color: #0f172a;
}

.page {
    max-width: 860px;
    margin: 0 auto;
    padding: 2rem 1rem 4rem;
    display: grid;
    gap: 1.25rem;
}

.hero h1 {
    margin: 0.25rem 0 0.5rem;
    font-size: clamp(1.5rem, 4vw, 2rem);
    line-height: 1.2;
    unicode-bidi: plaintext;
}

.links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    margin: 0.75rem 0 0;
    font-size: 0.85rem;
}

.links code {
    padding: 0.3rem 0.6rem;
    border-radius: 8px;
    background: #0f172a;
    color: #e2e8f0;
}

.links a {
    color: #6366f1;
    font-weight: 600;
}

.eyebrow {
    margin: 0;
    color: #6366f1;
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
}

.lede {
    margin: 0;
    max-width: 62ch;
    color: #64748b;
    line-height: 1.6;
    unicode-bidi: plaintext;
}

.panel {
    padding: 1.25rem;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    background: #ffffff;
}

.panel h2 {
    margin: 0 0 0.9rem;
    font-size: 1rem;
}

.controls {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 0.75rem;
}

.controls label,
.inline-control {
    display: grid;
    gap: 0.35rem;
    color: #64748b;
    font-size: 0.75rem;
    font-weight: 600;
}

.controls select,
.inline-control select,
.inline-control input {
    width: 100%;
    padding: 0.45rem 0.6rem;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    background: #fff;
    color: #0f172a;
    font: inherit;
    font-size: 0.85rem;
}

.switches {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    margin-top: 1rem;
    padding-top: 0.9rem;
    border-top: 1px dashed #e2e8f0;
}

.switches label {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    color: #64748b;
    font-size: 0.8rem;
}

.field {
    --jhg-font-size: 16px;
    max-width: 340px;
}

.output {
    display: grid;
    gap: 0.4rem;
    margin: 1rem 0 0;
}

.output > div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.45rem 0.6rem;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    font-size: 0.85rem;
}

.output dt {
    min-width: 5.5rem;
    color: #6366f1;
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
}

.output dd {
    margin: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: baseline;
    unicode-bidi: plaintext;
}

.output code,
.mode code {
    color: #6366f1;
    font-size: 0.75rem;
}

.row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 0.75rem;
}

.grow {
    flex: 1 1 240px;
}

.inline-control {
    flex: 0 0 90px;
}

.value-line {
    margin: 0.75rem 0 0;
    font-size: 0.85rem;
    unicode-bidi: plaintext;
}

.value-line.muted {
    color: #94a3b8;
    font-size: 0.75rem;
    font-family: ui-monospace, SFMono-Regular, monospace;
    overflow-wrap: anywhere;
}

.modes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1rem;
}

.mode {
    display: grid;
    gap: 0.5rem;
    align-content: start;
}

.mode-label {
    color: #64748b;
    font-size: 0.75rem;
    font-weight: 600;
}

.foot {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    color: #94a3b8;
    font-size: 0.75rem;
}

/* Dark demo shell (the pickers theme themselves through the `theme` prop). */
.page[data-theme='dark'] {
    color: #e2e8f0;
}

.page[data-theme='dark'] .panel {
    border-color: #1e293b;
    background: #111827;
}

.page[data-theme='dark'] .lede,
.page[data-theme='dark'] .controls label,
.page[data-theme='dark'] .inline-control,
.page[data-theme='dark'] .switches label,
.page[data-theme='dark'] .mode-label {
    color: #94a3b8;
}

.page[data-theme='dark'] .controls select,
.page[data-theme='dark'] .inline-control select,
.page[data-theme='dark'] .inline-control input {
    border-color: #334155;
    background: #1e293b;
    color: #e2e8f0;
}

.page[data-theme='dark'] .switches {
    border-color: #1e293b;
}

.page[data-theme='dark'] .output > div {
    border-color: #1e293b;
}

.page[data-theme='dark'] .output dt {
    color: #a5b4fc;
}

.page[data-theme='dark'] .value-line.muted,
.page[data-theme='dark'] .foot {
    color: #64748b;
}

body:has(.page[data-theme='dark']) {
    background: #0f172a;
}

@media (max-width: 560px) {
    .row {
        align-items: stretch;
    }

    .inline-control {
        flex: 1 1 120px;
    }
}
</style>
