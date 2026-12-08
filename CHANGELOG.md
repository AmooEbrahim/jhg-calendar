# Changelog

## 0.3.0

### Changed defaults
- `dir` is now `auto`: Persian and Arabic calendars are right-to-left. Pass `dir="ltr"` for the old layout.

### Added
- New time picker: hour and minute text inputs with steppers, in place of the dropdowns.
- `hour-format` (`24` default, `12`) and `combined-value` (one `YYYY-MM-DD HH:mm` model).
- `theme="class"`: follow a `.dark` ancestor.
- `#trigger` slot.
- `teleport`, `invalid`, `modal-class` and `animated` (default `true`) props.
- `--jhg-overlay-z` and field font-size/padding CSS variables.
- Range picker: continuous highlight, start/end summary (`show-summary`), day count, preset chips.
- `splitDateTime()` and the `hourFormat` option of `formatTimeValue()`.

### Fixed
- Escape in an open calendar no longer closes a surrounding dialog.
- Date-time values such as `2026-12-08 14:30` are no longer shown as empty.
- A minute outside `minute-step` is shown instead of being lost.
- The field's accessible name includes the selected value.
- Unmounting a closed modal picker no longer resets `body` overflow.
- No "Apply" button on inline calendars.
- Persian digits are no longer spread apart in fonts such as Vazirmatn.

### Behaviour notes
- Typed minutes are rounded to `minute-step` only when the prop is set.
- `CalendarLocaleUi` has new keys: `time`, `am`, `pm`, `increase`, `decrease`, `dayCount`, `dayCountOne`.
- The range highlight is drawn differently; custom CSS on range cells may need a look.

## 0.2.0

First public release.
