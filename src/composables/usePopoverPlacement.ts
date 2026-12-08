import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue';

/**
 * Flip the popover above the field when there is not enough room below.
 *
 * Only used in popover mode; modal and inline surfaces ignore the placement.
 */
export function usePopoverPlacement(
    rootRef: Ref<HTMLElement | null>,
    open: Ref<boolean>,
): { placement: Ref<'bottom' | 'top'> } {
    const placement = ref<'bottom' | 'top'>('bottom');

    function update() {
        if (!open.value || typeof window === 'undefined') return;

        const root = rootRef.value;
        const surface = root?.querySelector<HTMLElement>('.jhg-popover');
        if (!root || !surface) {
            placement.value = 'bottom';
            return;
        }

        const trigger = root.querySelector<HTMLElement>('.jhg-trigger') ?? root;
        const rect = surface.getBoundingClientRect();
        const triggerRect = trigger.getBoundingClientRect();
        const spaceBelow = window.innerHeight - triggerRect.bottom;
        const spaceAbove = triggerRect.top;

        placement.value =
            rect.bottom > window.innerHeight - 8 && spaceAbove > spaceBelow ? 'top' : 'bottom';
    }

    watch(open, async (value) => {
        placement.value = 'bottom';
        if (!value) return;

        await nextTick();
        update();
    });

    if (typeof window !== 'undefined') {
        window.addEventListener('resize', update);
    }

    onBeforeUnmount(() => {
        if (typeof window !== 'undefined') {
            window.removeEventListener('resize', update);
        }
    });

    return { placement };
}
