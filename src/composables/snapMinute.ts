/** Round a minute to the nearest multiple of `step`, staying within the hour. */
export function snapMinute(minute: number, step: number): number {
    if (!Number.isInteger(step) || step < 1 || step > 60) return minute;

    const snapped = Math.round(minute / step) * step;
    return snapped > 59 ? snapped - step : snapped;
}
