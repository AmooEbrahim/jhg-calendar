import { afterEach, describe, expect, it } from 'vitest';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import CalendarDateInput from '../src/components/CalendarDateInput.vue';
import CalendarRangeInput from '../src/components/CalendarRangeInput.vue';

enableAutoUnmount(afterEach);

const today = '2026-12-08';
const day = (iso: string) => `[data-jhg-date="${iso}"]`;

describe('CalendarDateInput', () => {
    it('emits the Gregorian ISO value', async () => {
        const wrapper = mount(CalendarDateInput, { props: { today, mode: 'inline' } });
        await wrapper.find(day('2026-12-10')).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-10']]);
    });

    it.each(['disabled', 'readonly'])('inline mode respects %s', async (flag) => {
        const wrapper = mount(CalendarDateInput, {
            props: { today, mode: 'inline', modelValue: today, clearable: true, [flag]: true },
        });
        await wrapper.find(day('2026-12-10')).trigger('click');
        for (const button of wrapper.findAll('.jhg-footer button')) await button.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('inline mode follows an external value change', async () => {
        const wrapper = mount(CalendarDateInput, { props: { today, mode: 'inline', modelValue: today } });
        await wrapper.setProps({ modelValue: '2028-05-05' });
        expect(wrapper.find(day('2028-05-05')).exists()).toBe(true);
    });
});

describe('CalendarRangeInput', () => {
    it('submits both ends in native forms', () => {
        const wrapper = mount(CalendarRangeInput, {
            props: { today, name: 'trip', modelValue: { start: '2026-12-01', end: '2026-12-05' } },
        });
        const fields = wrapper.findAll('input[type="hidden"]').map((input) => [
            input.attributes('name'),
            input.attributes('value'),
        ]);
        expect(fields).toEqual([
            ['trip[start]', '2026-12-01'],
            ['trip[end]', '2026-12-05'],
        ]);
    });

    it.each(['disabled', 'readonly'])('inline mode respects %s', async (flag) => {
        const wrapper = mount(CalendarRangeInput, {
            props: { today, mode: 'inline', showPresets: true, [flag]: true },
        });
        await wrapper.find(day('2026-12-10')).trigger('click');
        for (const button of wrapper.findAll('.jhg-footer button')) await button.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('inline mode keeps the visible month when the user completes a range', async () => {
        const wrapper = mount(CalendarRangeInput, {
            props: {
                today,
                mode: 'inline' as const,
                calendar: 'gregorian' as const,
                'onUpdate:modelValue': (value: unknown) => wrapper.setProps({ modelValue: value as never }),
            },
        });
        await wrapper.find(day('2026-12-10')).trigger('click');
        await wrapper.find('.jhg-nav:last-of-type').trigger('click');
        await wrapper.find(day('2027-01-20')).trigger('click');
        await flushPromises();
        expect(wrapper.find('.jhg-title').text()).toContain('January');
    });

    it('traps focus in the modal when there is no footer', async () => {
        const wrapper = mount(CalendarRangeInput, {
            props: { today, mode: 'modal' },
            attachTo: document.body,
        });
        await wrapper.find('.jhg-trigger').trigger('click');
        await flushPromises();

        const focused = document.querySelector<HTMLElement>('.jhg-modal [data-jhg-date][tabindex="0"]')!;
        focused.focus();
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        focused.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement?.className).toBe('jhg-modal-close');
    });
});
