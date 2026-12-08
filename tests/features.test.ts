import { afterEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import CalendarDateInput from '../src/components/CalendarDateInput.vue';
import CalendarRangeInput from '../src/components/CalendarRangeInput.vue';
import { formatTimeValue, splitDateTime } from '../src/core';

enableAutoUnmount(afterEach);
afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    document.body.removeAttribute('style');
    vi.useRealTimers();
});

const today = '2026-12-08';
const day = (iso: string) => `[data-jhg-date="${iso}"]`;
const q = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

function press(element: Element, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    element.dispatchEvent(event);
    return event;
}

/** A picker whose models are fed back, as `v-model` would. */
function mountDate(props: Record<string, unknown> = {}) {
    const wrapper = mount(CalendarDateInput, {
        attachTo: document.body,
        props: {
            today,
            ...props,
            'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
            'onUpdate:time': (value: string) => wrapper.setProps({ time: value }),
        },
    });
    return wrapper;
}

async function openIt(wrapper: ReturnType<typeof mount<any>>) {
    await wrapper.find('.jhg-trigger').trigger('click');
    await flushPromises();
}

describe('core', () => {
    it('splits date-time values', () => {
        expect(splitDateTime('2026-12-08 14:30')).toEqual({ date: '2026-12-08', time: '14:30' });
        expect(splitDateTime('2026-12-08T14:30:59.5')).toEqual({ date: '2026-12-08', time: '14:30' });
        expect(splitDateTime('2026-12-08')).toEqual({ date: '2026-12-08', time: '' });
        expect(splitDateTime('2026-12-08 25:00')).toEqual({ date: '2026-12-08', time: '' });
        expect(splitDateTime('2026-12-08T22:00:00Z')).toBeNull();
        expect(splitDateTime('2026-02-30 10:00')).toBeNull();
    });

    it('formats a 12-hour clock', () => {
        expect(formatTimeValue('00:05', { hourFormat: 12 })).toBe('12:05 AM');
        expect(formatTimeValue('14:30', { hourFormat: 12, calendar: 'jalali' })).toBe('۰۲:۳۰ ب.ظ');
        expect(formatTimeValue('14:30')).toBe('14:30');
    });
});

describe.each([
    ['CalendarDateInput', CalendarDateInput],
    ['CalendarRangeInput', CalendarRangeInput],
] as const)('%s shared behaviour', (_name, Picker) => {
    const build = (props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) =>
        mount(Picker as typeof CalendarDateInput, { attachTo: document.body, props: { today, ...props }, ...options });

    it('follows the locale direction by default', async () => {
        const jalali = build({ mode: 'inline' });
        expect(jalali.find('.jhg-panel').attributes('dir')).toBe('rtl');
        const gregorian = build({ mode: 'inline', calendar: 'gregorian' });
        expect(gregorian.find('.jhg-panel').attributes('dir')).toBe('ltr');
    });

    it.each(['popover', 'modal'])('keeps Escape from reaching the page (%s)', async (mode) => {
        const wrapper = build({ mode });
        await openIt(wrapper);
        const outer = vi.fn();
        document.addEventListener('keydown', outer);

        press(document.activeElement!, 'Escape');
        await flushPromises();

        expect(outer).not.toHaveBeenCalled();
        expect(wrapper.emitted('close')).toHaveLength(1);
        expect(document.activeElement).toBe(wrapper.find('.jhg-trigger').element);

        // Closed again: Escape belongs to the page.
        press(document.activeElement!, 'Escape');
        expect(outer).toHaveBeenCalledTimes(1);
        document.removeEventListener('keydown', outer);
    });

    it('keeps focus inside across month and year views', async () => {
        const wrapper = build({ calendar: 'gregorian' });
        await openIt(wrapper);
        for (const selector of ['[aria-label="Choose month"]', '[aria-label="Choose year"]', '.jhg-choice--active', '[aria-label="Choose month"]', '.jhg-choice']) {
            const button = q(`.jhg-popover ${selector}`);
            button.focus();
            button.click();
            await flushPromises();
            expect(q('.jhg-popover').contains(document.activeElement)).toBe(true);
        }
    });

    it('supports a custom trigger', async () => {
        const wrapper = build(
            {},
            {
                slots: {
                    trigger: (slot: any) =>
                        h('input', {
                            class: 'mine',
                            'data-open': String(slot.isOpen),
                            'data-value': slot.displayValue,
                            disabled: slot.disabled,
                            // Opening on focus must not loop when focus comes back.
                            onFocus: slot.open,
                        }),
                },
            },
        );
        expect(wrapper.find('.jhg-trigger').exists()).toBe(false);

        const input = q<HTMLInputElement>('.mine');
        input.focus();
        await flushPromises();
        expect(input.dataset.open).toBe('true');

        press(document.activeElement!, 'Escape');
        await flushPromises();
        expect(document.activeElement).toBe(input);
        expect(input.dataset.open).toBe('false');
        expect(wrapper.emitted('open')).toHaveLength(1);
    });

    it('teleports the popover and still handles outside clicks', async () => {
        const wrapper = build({ teleport: true, theme: 'dark', size: 'lg' }, { attrs: { style: '--jhg-accent: red' } });
        await openIt(wrapper);

        const popover = q('.jhg-popover--teleported');
        // (test-utils wraps it in a transition stub)
        expect(wrapper.element.contains(popover)).toBe(false);
        expect(popover.classList.contains('jhg--lg')).toBe(true);
        expect(popover.dataset.theme).toBe('dark');
        expect(popover.style.getPropertyValue('--jhg-accent')).toBe('red');

        popover.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
        expect(wrapper.emitted('close')).toBeUndefined();
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
        expect(wrapper.emitted('close')).toHaveLength(1);
    });

    it.each([
        ['modal', {}],
        ['popover', { teleport: true }],
    ])('mirrors a .dark ancestor on the teleported %s', async (mode, extra) => {
        const host = document.body.appendChild(document.createElement('div'));
        host.className = 'dark';
        const wrapper = mount(Picker as typeof CalendarDateInput, {
            attachTo: host,
            props: { today, theme: 'class', mode: mode as never, ...extra },
        });
        expect(wrapper.find('.jhg').attributes('data-theme')).toBe('class');
        await openIt(wrapper);

        const surface = () => q(mode === 'modal' ? '.jhg-modal' : '.jhg-popover');
        expect(surface().dataset.theme).toBe('dark');

        host.className = '';
        await flushPromises();
        expect(surface().dataset.theme).toBe('light');
    });

    it('marks an invalid field and names the value', async () => {
        const value = Picker === CalendarDateInput ? today : { start: today, end: today };
        const wrapper = build({ invalid: true, calendar: 'gregorian', modelValue: value, ariaLabel: 'Due' });
        const trigger = wrapper.find('.jhg-trigger');
        expect(trigger.attributes('aria-invalid')).toBe('true');
        expect(trigger.attributes('aria-label')).toMatch(/^Due: .*(2026|Dec)/);

        await wrapper.setProps({ invalid: false, modelValue: undefined });
        await wrapper.setProps({ modelValue: (Picker === CalendarDateInput ? '' : null) as never });
        expect(trigger.attributes('aria-invalid')).toBeUndefined();
        expect(trigger.attributes('aria-label')).toBe('Due');
    });

    it('applies modal-class', async () => {
        const wrapper = build({ mode: 'modal', modalClass: 'my-dialog' });
        await openIt(wrapper);
        expect(q('.jhg-modal').classList.contains('my-dialog')).toBe(true);
    });

    it('leaves body overflow alone when a closed modal unmounts', () => {
        const wrapper = build({ mode: 'modal' });
        document.body.style.overflow = 'clip';
        wrapper.unmount();
        expect(document.body.style.overflow).toBe('clip');
    });

    it('accepts date-time values without emitting', () => {
        const value = Picker === CalendarDateInput
            ? `${today} 14:30`
            : { start: `${today} 14:30`, end: '2026-12-10T09:00:00' };
        const wrapper = build({ calendar: 'gregorian', modelValue: value, name: 'f' });
        expect(wrapper.find('.jhg-value').text()).toContain(Picker === CalendarDateInput ? '2026-12-08' : '8 – 10');
        expect(wrapper.find('input[type="hidden"]').attributes('value')).toBe(today);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });
});

describe('combined date-time model', () => {
    const base = { calendar: 'gregorian', withTime: true, combinedValue: true };

    it('uses the current time for the first day picked', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-08T09:15:00Z'));
        const wrapper = mountDate({ ...base, timeZone: 'UTC' });
        await openIt(wrapper);
        q(day('2026-12-10')).click();
        expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-10 09:15']]);
        expect(wrapper.emitted('update:time')).toBeUndefined();
    });

    it('keeps the time when the day changes', async () => {
        const wrapper = mountDate({ ...base, modelValue: '2026-12-08 14:37' });
        await openIt(wrapper);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.find('.jhg-value').text()).toBe('2026-12-08 14:37');
        q(day('2026-12-10')).click();
        expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-10 14:37']]);
    });

    it('holds a time chosen before any day', async () => {
        const wrapper = mountDate(base);
        await openIt(wrapper);
        const hour = q<HTMLInputElement>('[data-jhg-time="hour"]');
        hour.value = '18';
        hour.dispatchEvent(new Event('input'));
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        q(day('2026-12-10')).click();
        expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-10 18:00']]);
    });
});

describe('time inputs', () => {
    const base = { mode: 'inline', calendar: 'gregorian', withTime: true, modelValue: today };
    const input = (part: string) => q<HTMLInputElement>(`[data-jhg-time="${part}"]`);

    async function type(part: string, text: string) {
        const element = input(part);
        element.focus();
        element.value = '';
        for (const char of text) {
            element.value += char;
            element.dispatchEvent(new Event('input'));
            await flushPromises();
        }
    }

    it('replaces the dropdowns and shows any minute', () => {
        mountDate({ ...base, time: '14:37', minuteStep: 5 });
        expect(document.querySelector('select')).toBeNull();
        expect([input('hour').value, input('minute').value]).toEqual(['14', '37']);
    });

    it('moves from hour to minute while typing', async () => {
        const wrapper = mountDate({ ...base, time: '' });
        await type('hour', '16');
        expect(document.activeElement).toBe(input('minute'));
        await type('minute', '07');
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['16:07']);
        await type('hour', '7');
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['07:07']);
    });

    it('accepts Persian digits', async () => {
        const wrapper = mountDate({ ...base, calendar: 'jalali', time: '10:00' });
        await type('minute', '۴۵');
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['10:45']);
        expect(input('minute').value).toBe('۴۵');
    });

    it('snaps typed minutes only when minute-step is set', async () => {
        const wrapper = mountDate({ ...base, time: '10:00', minuteStep: 15 });
        await type('minute', '52');
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['10:45']);
    });

    it('steps with the arrow keys and buttons, and wraps', async () => {
        const wrapper = mountDate({ ...base, time: '23:37' });
        const last = () => wrapper.emitted('update:time')!.slice(-1)[0]![0];
        press(input('minute'), 'ArrowUp');
        expect(last()).toBe('23:40');
        press(input('minute'), 'ArrowDown');
        expect(last()).toBe('23:35');
        q('[aria-label="Increase Hour"]').click();
        expect(last()).toBe('00:35');
    });

    it('edits a 12-hour clock while emitting 24-hour values', async () => {
        const wrapper = mountDate({ ...base, time: '14:30', hourFormat: '12' });
        const last = () => wrapper.emitted('update:time')!.slice(-1)[0]![0];
        expect(input('hour').value).toBe('02');
        q('[data-jhg-period="am"]').click();
        expect(last()).toBe('02:30');
        await type('hour', '12');
        expect(last()).toBe('00:30');
        q('[data-jhg-period="pm"]').click();
        expect(last()).toBe('12:30');
        expect(wrapper.find('.jhg-time').attributes('dir')).toBe('ltr');
    });

    it('keeps half-typed digits when the picker closes', async () => {
        const wrapper = mountDate({ calendar: 'gregorian', withTime: true, modelValue: today, time: '10:00' });
        await openIt(wrapper);
        await type('minute', '3');
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['10:03']);
    });

    it('does not submit a surrounding form on Enter', () => {
        mountDate({ ...base, time: '10:00' });
        expect(press(input('minute'), 'Enter').defaultPrevented).toBe(true);
    });
});

describe('range presentation', () => {
    it('draws one band and previews the end', async () => {
        const Host = defineComponent(() => {
            const value = ref(null);
            return () =>
                h(CalendarRangeInput, {
                    today,
                    mode: 'inline',
                    calendar: 'gregorian',
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: any) => (value.value = next),
                });
        });
        const wrapper = mount(Host);
        const band = (iso: string) => wrapper.find(day(iso)).attributes('data-jhg-band');
        const end = () => wrapper.find('[data-jhg-summary="end"]');

        await wrapper.find(day('2026-12-10')).trigger('click');
        expect(end().attributes('data-jhg-active')).toBe('true');
        expect(band('2026-12-10')).toBeUndefined();

        // Hovering before the start flips the caps.
        await wrapper.find(day('2026-12-07')).trigger('mouseenter');
        expect([band('2026-12-07'), band('2026-12-08'), band('2026-12-10')]).toEqual(['start', 'middle', 'end']);
        expect(end().attributes('data-jhg-preview')).toBe('true');
        expect(wrapper.find('.jhg-day-count').text()).toBe('4 days');

        await wrapper.find(day('2026-12-12')).trigger('click');
        expect([band('2026-12-10'), band('2026-12-11'), band('2026-12-12')]).toEqual(['start', 'middle', 'end']);
        expect(end().text()).toContain('Dec 12, 2026');
        expect(wrapper.findAll('.jhg-summary-item[data-jhg-active]')).toHaveLength(0);
    });

    it('highlights the active preset and can hide the summary', () => {
        const wrapper = mount(CalendarRangeInput, {
            props: { today, mode: 'inline', showPresets: true, showSummary: false, modelValue: { start: today, end: today } },
        });
        expect(wrapper.find('.jhg-summary').exists()).toBe(false);
        expect(wrapper.find('[data-jhg-preset="today"]').attributes('aria-pressed')).toBe('true');
        expect(wrapper.find('[data-jhg-preset="year"]').attributes('aria-pressed')).toBe('false');
    });

    it('restores the previous value when closed halfway, once', async () => {
        const previous = { start: '2026-12-01 08:00', end: '2026-12-03' };
        const wrapper = mount(CalendarRangeInput, {
            attachTo: document.body,
            props: {
                today,
                modelValue: previous,
                'onUpdate:modelValue': (value: any) => wrapper.setProps({ modelValue: value }),
            },
        });
        await openIt(wrapper);
        q(day('2026-12-10')).click();
        await flushPromises();
        (wrapper.vm as any).open();
        press(document.activeElement!, 'Escape');
        await flushPromises();
        expect(wrapper.emitted('update:modelValue')!.slice(-1)[0]).toEqual([previous]);
    });
});

describe('found in a real integration', () => {
    const shiftTab = (element: Element) => press(element, 'Tab', { shiftKey: true });

    it.each([
        ['modal', {}],
        ['popover', { teleport: true }],
    ])('keeps Shift+Tab from escaping a %s after a blank click', async (mode, extra) => {
        const wrapper = mountDate({ mode, ...extra });
        await openIt(wrapper);
        const surface = q(mode === 'modal' ? '.jhg-modal' : '.jhg-popover');
        surface.focus();

        const event = shiftTab(surface);
        expect(event.defaultPrevented).toBe(true);
        expect(surface.contains(document.activeElement) || mode === 'popover').toBe(true);

        // Tab from there simply enters the surface.
        if (mode === 'modal') {
            surface.focus();
            expect(press(surface, 'Tab').defaultPrevented).toBe(false);
        }
    });

    it('closes the popover when focus moves elsewhere', async () => {
        const outside = document.body.appendChild(document.createElement('input'));
        const wrapper = mountDate();
        await openIt(wrapper);
        outside.focus();
        await flushPromises();
        expect(wrapper.emitted('close')).toHaveLength(1);
        expect(document.activeElement).toBe(outside);
    });

    it('closes a modal on a backdrop click and returns focus', async () => {
        const wrapper = mountDate({ mode: 'modal' });
        q('.jhg-trigger').focus();
        await openIt(wrapper);
        const overlay = q('.jhg-overlay');

        // A drag that starts inside the dialog is not a backdrop click.
        q('.jhg-modal').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        overlay.click();
        expect(wrapper.emitted('close')).toBeUndefined();

        overlay.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        overlay.click();
        await flushPromises();
        expect(wrapper.emitted('close')).toHaveLength(1);
        expect(document.activeElement).toBe(q('.jhg-trigger'));
    });

    it('keeps focus on the field after the clear button', async () => {
        const wrapper = mountDate({ modelValue: today, clearable: true });
        q('.jhg-clear').focus();
        await wrapper.find('.jhg-clear').trigger('click');
        expect(document.activeElement).toBe(q('.jhg-trigger'));
    });

    it('focuses the current year in the year view', async () => {
        const wrapper = mountDate({ calendar: 'gregorian' });
        await openIt(wrapper);
        q('[aria-label="Choose year"]').click();
        await flushPromises();
        expect(document.activeElement?.textContent?.trim()).toBe('2026');
    });

    it('starts a new entry after a completed minute', async () => {
        mountDate({ mode: 'inline', withTime: true, modelValue: today, time: '10:00', minuteStep: 15 });
        const minute = q<HTMLInputElement>('[data-jhg-time="minute"]');
        minute.focus();
        minute.value = '45';
        minute.dispatchEvent(new Event('input'));
        expect([minute.selectionStart, minute.selectionEnd]).toEqual([0, 2]);
    });

    it('puts the current time on the minute step', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-08T16:43:00Z'));
        const wrapper = mountDate({ withTime: true, combinedValue: true, timeZone: 'UTC', minuteStep: 15, mode: 'inline' });
        await wrapper.find(day('2026-12-10')).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-10 16:45']]);
    });

    it('localizes a one-day count', () => {
        const wrapper = mount(CalendarRangeInput, {
            props: { today, mode: 'inline', numbering: 'latin', modelValue: { start: today, end: today } },
        });
        expect(wrapper.find('.jhg-day-count').text()).toBe('1 روز');
    });

    it('marks days of a disabled inline picker', () => {
        const wrapper = mountDate({ mode: 'inline', disabled: true });
        expect(wrapper.find(day(today)).attributes('aria-disabled')).toBe('true');
        expect(wrapper.find('.jhg-panel').attributes('data-jhg-locked')).toBe('disabled');
    });

    it('previews a range picked with the keyboard', async () => {
        const wrapper = mount(CalendarRangeInput, {
            attachTo: document.body,
            props: {
                today,
                mode: 'inline' as const,
                calendar: 'gregorian' as const,
                'onUpdate:modelValue': (value: any) => wrapper.setProps({ modelValue: value }),
            },
        });
        await wrapper.find(day('2026-12-10')).trigger('click');
        await flushPromises();
        press(q(day('2026-12-10')), 'ArrowRight');
        press(q('.jhg-grid'), 'ArrowRight');
        await flushPromises();
        expect(wrapper.find('.jhg-day-count').text()).toBe('3 days');
        expect(wrapper.find(day('2026-12-11')).attributes('data-jhg-band')).toBe('middle');
    });
});

describe('typing like a keyboard', () => {
    /** Insert a character over the current selection, as a browser does. */
    async function keystroke(char: string) {
        const input = document.activeElement as HTMLInputElement;
        const from = input.selectionStart ?? input.value.length;
        const to = input.selectionEnd ?? from;
        input.value = input.value.slice(0, from) + char + input.value.slice(to);
        input.setSelectionRange(from + 1, from + 1);
        input.dispatchEvent(new Event('input'));
        await flushPromises();
    }

    it.each([
        ['0730', '07:30'],
        ['1245', '12:45'],
        ['2230', '22:30'],
        ['7:15', '07:15'],
    ])('reads %s typed into an empty time as %s', async (keys, expected) => {
        const wrapper = mountDate({ mode: 'inline', withTime: true, modelValue: today, time: '' });
        q('[data-jhg-time="hour"]').focus();

        for (const key of keys) {
            // The first digit of "7" already advances, so ":" lands on the minutes.
            if (key === ':') continue;
            await keystroke(key);
        }

        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual([expected]);
    });

    it('advances on ":" with the minutes selected', async () => {
        const wrapper = mountDate({ mode: 'inline', withTime: true, modelValue: today, time: '' });
        q('[data-jhg-time="hour"]').focus();
        await keystroke('1');
        press(document.activeElement!, ':');
        await flushPromises();
        await keystroke('2');
        await keystroke('5');
        expect(wrapper.emitted('update:time')!.slice(-1)[0]).toEqual(['01:25']);
    });
});
