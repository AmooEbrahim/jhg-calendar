import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue';

const GAP = 4;
const EDGE = 8;

/** Variables a teleported popover can no longer inherit from the picker. */
const VARIABLES = [
    'bg', 'fg', 'muted', 'border', 'hover-bg', 'accent', 'accent-fg', 'accent-text', 'ring',
    'danger', 'danger-bg', 'range-bg', 'range-fg', 'popover-bg', 'popover-border', 'shadow',
    'radius', 'cell-radius', 'cell-size', 'font', 'font-size', 'overlay-z',
].map((name) => `--jhg-${name}`);

interface PositionOptions {
    open: Ref<boolean>;
    root: () => HTMLElement | null;
    /** Element the popover is attached to. */
    reference: () => Element | null;
    surface: () => HTMLElement | null;
    teleport: () => boolean;
    rtl: () => boolean;
    /** Changes here mean the copied variables must be read again. */
    theme: () => unknown;
}

/**
 * Flip the popover above the field when there is no room below, keep it inside
 * the viewport, and position it from scratch when it is teleported.
 */
export function usePopoverPosition(options: PositionOptions) {
    const placement = ref<'bottom' | 'top'>('bottom');
    const style = ref<Record<string, string>>({});
    let resizeObserver: ResizeObserver | null = null;

    function update() {
        const root = options.root();
        const reference = options.reference();
        const surface = options.surface();
        if (!options.open.value || !root || !reference || !surface) return;

        const rect = reference.getBoundingClientRect();
        const width = surface.offsetWidth;
        const height = surface.offsetHeight;
        const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
        const below = window.innerHeight - rect.bottom;

        // Flip only when it really fits above; otherwise the page can still scroll down.
        placement.value = height + EDGE > below && rect.top >= height + GAP ? 'top' : 'bottom';

        const clamp = (value: number, size: number, viewport: number) =>
            Math.max(EDGE, Math.min(value, viewport - size - EDGE));
        // Aligned with the trigger, which may be much narrower than the picker.
        const alignedLeft = clamp(
            options.rtl() ? rect.right - width : rect.left,
            width,
            viewportWidth,
        );

        if (!options.teleport()) {
            // offsetLeft ignores transforms, so the open animation does not skew it.
            const left = root.getBoundingClientRect().left + surface.offsetLeft;
            const shift = width ? Math.round(alignedLeft - left) : 0;
            style.value = shift ? { translate: `${shift}px 0` } : {};
            return;
        }

        let top = placement.value === 'top' ? rect.top - height - GAP : rect.bottom + GAP;
        // Nothing can scroll a fixed popover into view, so keep it on screen for
        // as long as its trigger is.
        if (rect.bottom > 0 && rect.top < window.innerHeight) {
            top = clamp(top, height, window.innerHeight);
        }

        const computed = getComputedStyle(root);
        const next: Record<string, string> = {
            left: `${Math.round(alignedLeft)}px`,
            top: `${Math.round(top)}px`,
            fontFamily: computed.fontFamily,
        };

        for (const name of VARIABLES) {
            const value = computed.getPropertyValue(name).trim();
            if (value) next[name] = value;
        }

        style.value = next;
    }

    function detach() {
        window.removeEventListener('resize', update);
        window.removeEventListener('scroll', update, true);
        resizeObserver?.disconnect();
        resizeObserver = null;
    }

    watch(options.open, async (isOpen) => {
        if (typeof window === 'undefined') return;
        detach();
        // Placement is left alone on close so the leave animation does not jump.
        if (!isOpen) return;

        placement.value = 'bottom';
        style.value = {};
        await nextTick();
        if (!options.open.value) return;

        update();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);

        const surface = options.surface();
        if (surface && typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(update);
            resizeObserver.observe(surface);
        }
    });

    watch(options.theme, () => nextTick(update));

    onBeforeUnmount(() => {
        if (typeof window !== 'undefined') detach();
    });

    return { placement, style };
}
