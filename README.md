# jhg-calendar

[![npm](https://img.shields.io/npm/v/jhg-calendar.svg)](https://www.npmjs.com/package/jhg-calendar)
[![CI](https://github.com/AmooEbrahim/jhg-calendar/actions/workflows/ci.yml/badge.svg)](https://github.com/AmooEbrahim/jhg-calendar/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/jhg-calendar.svg)](LICENSE)

**J**alali (Persian/Shamsi), **H**ijri (Umm al-Qura) and **G**regorian date and
range pickers for Vue 3, with framework-agnostic date utilities.

**[Live demo](https://amooebrahim.github.io/jhg-calendar/)**

> انتخابگر تاریخ و بازه‌ی تاریخ شمسی، قمری و میلادی برای Vue 3. مقدار ذخیره‌شده همیشه تاریخ میلادی `YYYY-MM-DD` است.

| Jalali | Hijri | Gregorian, dark | Range |
| --- | --- | --- | --- |
| <img src="https://raw.githubusercontent.com/AmooEbrahim/jhg-calendar/main/docs/jalali.png" width="230" alt="Jalali picker"> | <img src="https://raw.githubusercontent.com/AmooEbrahim/jhg-calendar/main/docs/hijri.png" width="230" alt="Hijri picker"> | <img src="https://raw.githubusercontent.com/AmooEbrahim/jhg-calendar/main/docs/gregorian-dark.png" width="230" alt="Gregorian picker in dark mode"> | <img src="https://raw.githubusercontent.com/AmooEbrahim/jhg-calendar/main/docs/range.png" width="230" alt="Jalali range picker with presets"> |

The package follows one rule everywhere: **values are always Gregorian ISO dates
(`YYYY-MM-DD`)**. Jalali and Hijri are display-only projections — never stored,
never parsed with `new Date(string)`, never sent to a backend.

## Features

- Single-date picker and date-range picker (separate components, shared panel)
- Three calendars everywhere, switchable inside the picker
- Localization: English, Persian and Arabic — with per-calendar defaults
- Persian/Arabic/Gregorian month and weekday names, localized digits
- Month and year views (click the title)
- Optional time selection (`HH:mm`) alongside the date
- Holiday datasets per country (Iran, Saudi Arabia, UAE) with red highlighting and names
- Weekend highlighting with configurable weekend days
- `disableFuture` / `disablePast` / `disabledDates` / custom `isDateDisabled`
- Popover, inline and modal modes; modal has a focus trap and scroll lock
- Range presets, max range length, hover preview, clearable fields
- Dark mode, RTL-aware layout, keyboard navigation, ARIA grid semantics
- Plain CSS with variables and stable `data-jhg-*` attributes — no Tailwind
- TypeScript types included

## Install

```bash
npm install jhg-calendar
```

`vue` (3.5 or newer) is a peer dependency. `@internationalized/date` is installed automatically.

## Quick start

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { CalendarDateInput, CalendarRangeInput } from 'jhg-calendar';
import 'jhg-calendar/style.css';
import type { CalendarRange } from 'jhg-calendar';

const date = ref('2026-11-29');
const range = ref<CalendarRange | null>(null);
</script>

<template>
    <CalendarDateInput v-model="date" calendar="jalali" clearable />
    <CalendarRangeInput v-model="range" calendar="jalali" show-presets clearable />
</template>
```

Global registration:

```ts
import { createApp } from 'vue';
import JhgCalendar from 'jhg-calendar';
import 'jhg-calendar/style.css';

createApp(App).use(JhgCalendar).mount('#app');
// registers <CalendarDateInput> and <CalendarRangeInput>
```

## Calendar and locale

`calendar` controls the grid math. `locale` controls text and digits. They are
independent, so `calendar="gregorian" locale="fa"` is valid.

| Calendar    | Default locale | Digits  | Locale direction |
| ----------- | -------------- | ------- | --------- |
| `gregorian` | `en`           | Latin   | LTR       |
| `jalali`    | `fa`           | Persian | RTL       |
| `hijri`     | `ar`           | Arabic  | RTL       |

```vue
<CalendarDateInput v-model="date" calendar="hijri" locale="fa" />
<CalendarDateInput v-model="date" :locale="{ code: 'fa', ui: { today: 'همین امروز' } }" />
```

`locale` accepts `'en' | 'fa' | 'ar'` or a partial override object
(`{ code, dir, digits, months, monthsShort, weekdays, weekdaysShort, ui }`).

`numbering` is `'auto'` (locale digits), `'latin'` or `'native'`.

The panel sets `lang` on itself and defaults to LTR regardless of locale; pass
`dir="rtl"` to mirror the layout or `dir="auto"` to follow the locale.

## Holidays

Three datasets ship with the package, keyed by Gregorian date:

| Code | Country              | Coverage  | Notes                                                    |
| ---- | -------------------- | --------- | -------------------------------------------------------- |
| `IR` | Iran                 | 2023-2027 | Official calendar centre data, incl. Nowruz and observances |
| `SA` | Saudi Arabia         | 2024-2029 | Umm al-Qura computation + Founding/National Day           |
| `AE` | United Arab Emirates | 2024-2029 | Umm al-Qura computation + national days                   |

```vue
<CalendarDateInput v-model="date" show-holidays holiday-country="IR" />
```

Islamic dates for `SA`/`AE` are computed from the Umm al-Qura calendar and can
differ by a day from official local announcements.

Custom dataset:

```ts
import { defineHolidayDataset } from 'jhg-calendar';

const myHolidays = defineHolidayDataset({
    country: 'XX',
    name: 'Example',
    days: {
        '2026-12-25': ['Christmas'],
        '2026-12-31': ['New Year Eve'],
    },
});
```

```vue
<CalendarDateInput v-model="date" show-holidays :holidays="myHolidays" />
```

`show-holidays` only controls rendering; pass `:holidays="null"` to opt out of the
built-in country lookup. Holiday names appear in the day's `title` and the cell
gets `data-jhg-holiday="true"` plus a dot marker.

## Weekends

```vue
<CalendarDateInput
    v-model="date"
    show-weekends
    :weekend-days="[4, 5]"
/>
```

`weekend-days` uses JavaScript weekday indexes (`0` = Sunday … `6` = Saturday).
Weekends are highlighted, not disabled; combine with `disabled-dates` or
`is-date-disabled` if they must be unselectable.

## Modes

```vue
<CalendarDateInput v-model="date" />                    <!-- popover -->
<CalendarDateInput v-model="date" mode="inline" />      <!-- always visible -->
<CalendarDateInput v-model="date" mode="modal" />       <!-- centered dialog -->
```

The modal locks page scroll, traps focus, restores focus on close and closes on
Escape or backdrop click. `data-theme` is carried onto the teleported node so
dark mode keeps working. The popover automatically flips above the field when
there is not enough room below it.

## Time

The date stays a plain ISO date; time is a separate `HH:mm` model:

```vue
<CalendarDateInput v-model="date" v-model:time="time" with-time :minute-step="15" />
```

Use `zonedDateTimeToISO(date, time, timeZone)` from the core to turn the pair into
a UTC instant for the backend.

## Calendar switcher

```vue
<CalendarDateInput
    v-model="date"
    show-switcher
    :calendars="['gregorian', 'jalali', 'hijri']"
/>
```

Switching re-anchors the view on the selected date in the new calendar and keeps
the value unchanged. Use `v-model:calendar` to observe the choice.

## Range picker

```vue
<CalendarRangeInput
    v-model="range"
    show-presets
    :max-range-length="14"
    clearable
/>
```

`v-model` is `{ start: string; end: string } | null`. While the user is picking,
`{ start, end: '' }` is emitted so partial selections can be shown; closing the
picker without completing the range restores the previous value. Reversed
clicks are ordered automatically; `max-range-length` clamps the end date in
either direction and disables days further than the limit once a start is
chosen. Presets are Today / This week / This month / This year and stay hidden
unless `show-presets` is set.

## Props

Shared by both components:

| Prop             | Type                                        | Default          | Description                              |
| ---------------- | ------------------------------------------- | ---------------- | ---------------------------------------- |
| `modelValue`     | `string` / `CalendarRange \| null`           | `''` / `null`    | Gregorian ISO value.                     |
| `calendar`       | `'gregorian' \| 'jalali' \| 'hijri'`         | `'jalali'`       | Display calendar.                        |
| `locale`         | `LocaleCode \| LocaleOverrides`               | per calendar     | Labels and digits.                       |
| `week-start`     | `number \| string`                            | `6`              | `0` = Sunday … `6` = Saturday.           |
| `min` / `max`    | `string`                                      | `''`             | Selectable bounds (Gregorian ISO).       |
| `disable-future` | `boolean`                                     | `false`          | Disable days after today.                |
| `disable-past`   | `boolean`                                     | `false`          | Disable days before today.               |
| `disabled-dates` | `string[]`                                    | `[]`             | Explicit blackout dates.                 |
| `is-date-disabled` | `(iso) => boolean`                          | —                | Custom rule per day.                     |
| `show-weekends`  | `boolean`                                     | `false`          | Highlight weekend days.                  |
| `weekend-days`   | `number[]`                                    | `[4, 5]`         | Thu/Fri by default.                      |
| `show-holidays`  | `boolean`                                     | `false`          | Highlight holidays.                      |
| `holidays`       | `string \| HolidayDataset \| null`            | country lookup   | Dataset or country code.                 |
| `holiday-country`| `'IR' \| 'SA' \| 'AE'`                        | `'IR'`           | Which built-in dataset to use.           |
| `show-switcher`  | `boolean`                                     | `false`          | Show the calendar switcher.              |
| `calendars`      | `CalendarType[]`                               | all three        | Switcher options.                        |
| `theme`          | `'auto' \| 'light' \| 'dark'`                 | `'auto'`         | Colour scheme.                           |
| `dir`            | `'auto' \| 'ltr' \| 'rtl'`                    | `'ltr'`          | Panel direction (`auto` follows locale).   |
| `mode`           | `'popover' \| 'inline' \| 'modal'`            | `'popover'`      | Surface.                                 |
| `size`           | `'sm' \| 'md' \| 'lg'`                        | `'md'`           | Cell size.                               |
| `clearable`      | `boolean`                                     | `false`          | Show a clear button.                     |
| `disabled` / `readonly` | `boolean`                              | `false`          | Field state.                             |
| `numbering`      | `'auto' \| 'latin' \| 'native'`               | `'auto'`         | Digit style.                             |
| `today`          | `string`                                      | current date     | Pin "today" (tests/SSR).                 |
| `time-zone`      | `string`                                      | `'Asia/Tehran'`  | Timezone used to compute today.          |
| `name`           | `string`                                      | `''`             | Hidden input name for native forms. The range picker submits `name[start]` and `name[end]`. |

`CalendarDateInput` only: `with-time`, `time` (`v-model:time`), `minute-step`.
`CalendarRangeInput` only: `max-range-length`, `show-presets`.

### Events

| Event               | Payload                     |
| ------------------- | --------------------------- |
| `update:modelValue` | `string` / `CalendarRange \| null` |
| `update:calendar`   | `CalendarType`              |
| `update:time`       | `string` (single picker)    |
| `change`            | same as `modelValue`        |
| `open` / `close`    | —                           |
| `clear`             | —                           |

Both components expose `open()`, `close()` and `toggle()`.

## Theming

The stylesheet is plain CSS. Colours come from variables declared on
`:where(.jhg)` (zero specificity), so a normal class of yours always wins:

```css
.my-picker {
    --jhg-accent: #0ea5e9;
    --jhg-radius: 10px;
    --jhg-cell-size: 40px;
    --jhg-font-size: 15px;
}
```

Variables: `--jhg-bg`, `--jhg-fg`, `--jhg-muted`, `--jhg-border`,
`--jhg-hover-bg`, `--jhg-accent`, `--jhg-accent-fg`, `--jhg-accent-text`,
`--jhg-ring`, `--jhg-danger`, `--jhg-danger-bg`, `--jhg-range-bg`,
`--jhg-range-fg`, `--jhg-popover-bg`, `--jhg-popover-border`, `--jhg-shadow`,
`--jhg-radius`, `--jhg-cell-radius`, `--jhg-cell-size`, `--jhg-font`,
`--jhg-font-size`, `--jhg-z`.

Every day cell exposes stable attributes for custom CSS:
`data-jhg-date`, `data-jhg-selected`, `data-jhg-range-start`,
`data-jhg-range-end`, `data-jhg-in-range`, `data-jhg-today`,
`data-jhg-disabled`, `data-jhg-outside`, `data-jhg-holiday`,
`data-jhg-weekend`. The panel exposes `data-jhg-view` and the root
`data-theme`.

```css
.my-picker .jhg-day[data-jhg-holiday] {
    font-weight: 700;
}
```

## Keyboard and accessibility

The grid is a roving-tabindex `role="grid"`: arrows move by day, `PageUp` /
`PageDown` by month (`Shift` = year), `Home` / `End` move to the week edges,
`Enter` / `Space` select, `Escape` closes and returns focus to the trigger.
Disabled days use `aria-disabled` and stay focusable. Today is `aria-current="date"`.
The modal traps focus and restores it on close.

## Core API

```ts
import {
    formatDate,
    formatDateRange,
    formatMonthYear,
    getDateParts,
    monthMatrix,
    boundsForPreset,
    isHoliday,
    IR_HOLIDAYS,
} from 'jhg-calendar/core';
```

| Function                                    | Purpose                                    |
| ------------------------------------------- | ------------------------------------------ |
| `formatDate(iso, opts)`                     | Long/short/numeric, locale-aware.          |
| `formatDateRange(start, end, opts)`         | Collapses shared month/year.               |
| `formatMonthYear(year, month, opts)`        | Localized header label.                    |
| `formatWeekday(iso, opts)`                  | Weekday name.                              |
| `getDateParts(iso, calendar, locale?)`      | Numeric parts + localized labels.          |
| `todayISO(timeZone?)`                       | Today in a timezone.                       |
| `parseISODate(value)`                       | Strict parser; rejects impossible dates.   |
| `calendarParts(iso, calendar?)`             | Numeric parts in a display calendar.       |
| `monthGrid(year, month, cal?, ws?)`         | Days in month + leading blanks.            |
| `monthMatrix(year, month, cal?, ws?)`       | 42 cells with adjacent-month days.         |
| `isoFromCalendarParts(y, m, d, cal?)`       | Parts → Gregorian ISO.                     |
| `shiftMonth(year, month, delta)`            | Month navigation.                          |
| `addDaysISO(iso, days)`                     | Date arithmetic.                           |
| `diffDays(from, to)`                        | Whole-day difference.                      |
| `startOfWeekISO(iso, weekStart?)`           | Week start.                                |
| `boundsForPreset(preset, opts)`             | Today/week/month/year ranges.              |
| `normalizeRange(start, end)`                | Ordered `CalendarRange`.                   |
| `isWithinRange(iso, start, end)`            | Range membership.                          |
| `rangeLength(range)`                        | Inclusive day count.                        |
| `holidayNames(iso, dataset)` / `isHoliday`  | Holiday lookup.                            |
| `formatTimeValue`, `formatTimeOfDay`        | Localized time strings.                    |
| `zonedDateTimeToISO(date, time, tz?)`       | Wall-clock → UTC instant.                  |

Constants and types: `CALENDAR_TYPES`, `CALENDAR_IDS`, `MONTHS`, `WEEKDAYS`,
`LOCALES`, `DEFAULT_LOCALE_FOR_CALENDAR`, `HOLIDAY_COUNTRIES`,
`BUILT_IN_HOLIDAYS`, `IR_HOLIDAYS`, `SA_HOLIDAYS`, `AE_HOLIDAYS`,
`DEFAULT_SETTINGS`, `CalendarType`, `CalendarRange`, `CalendarLocale`,
`HolidayDataset`, `LocaleInput`, `NumberingSystem`.

## Development

```bash
npm install
npm run dev        # demo at http://localhost:5173
npm test
npm run build      # type check, then dist/ + declarations
npm run build:demo # static demo in demo-dist/
```

## License

MIT. The Iran holiday data has its own notice in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
