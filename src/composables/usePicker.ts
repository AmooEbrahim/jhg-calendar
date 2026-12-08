import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue';

export type PickerMode = 'popover' | 'inline' | 'modal';
export type PickerTheme = 'auto' | 'light' | 'dark' | 'class';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

interface PickerOptions {
    props: { readonly mode: PickerMode; readonly theme: PickerTheme };
    rootRef: Ref<HTMLElement | null>;
    /** Wraps the field or the custom trigger. */
    anchor: () => HTMLElement | null;
    /** The popover or dialog element, which may be teleported. */
    surface: () => HTMLElement | null;
    locked: () => boolean;
    onOpen: () => void;
    onClose: () => void;
}

/** Open state, dismissal, focus return and theme shared by both pickers. */
export function usePicker(options: PickerOptions) {
    const { props, rootRef } = options;
    const open = ref(false);
    const classDark = ref(false);
    let opener: HTMLElement | null = null;
    let returningFocus = false;
    let observer: MutationObserver | null = null;

    function returnFocus() {
        const anchor = options.anchor();
        const usable =
            opener?.isConnected &&
            opener !== document.body &&
            (props.mode === 'modal' || anchor?.contains(opener));
        const target = usable ? opener : anchor?.querySelector<HTMLElement>(FOCUSABLE);

        // A custom trigger may open on focus: do not reopen while handing focus back.
        returningFocus = true;
        target?.focus();
        returningFocus = false;
    }

    function openPicker() {
        if (open.value || returningFocus || options.locked()) return;

        opener = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
        watchClassTheme();
        open.value = true;
        options.onOpen();
    }

    function closePicker({ focus = false }: { focus?: boolean } = {}) {
        if (!open.value) return;

        options.onClose();
        open.value = false;

        if (focus || props.mode === 'modal') returnFocus();
        opener = null;
    }

    function togglePicker() {
        if (open.value) {
            closePicker();
        } else {
            openPicker();
        }
    }

    /** Tabbing away closes the popover; a lost focus (no target) does not. */
    function onFocusOut(event: FocusEvent) {
        const next = event.relatedTarget as Node | null;
        if (!next || !open.value || props.mode !== 'popover') return;

        const inside = [rootRef.value, options.surface()].some((node) => node?.contains(next));
        if (!inside) closePicker();
    }

    /** Escape on the component itself, so it never reaches a parent dialog. */
    function onEscape(event: KeyboardEvent) {
        if (event.key !== 'Escape' || !open.value || props.mode === 'inline') return;

        event.preventDefault();
        event.stopPropagation();
        closePicker({ focus: true });
    }

    function onDocumentPointerDown(event: PointerEvent) {
        const path = event.composedPath();
        const inside = [rootRef.value, options.surface()].some((node) => node && path.includes(node));

        if (!inside) closePicker();
    }

    // Fallback for when focus is outside the picker.
    function onDocumentKeydown(event: KeyboardEvent) {
        if (event.key === 'Escape') closePicker({ focus: true });
    }

    function removeDocumentListeners() {
        if (typeof document === 'undefined') return;
        document.removeEventListener('pointerdown', onDocumentPointerDown);
        document.removeEventListener('keydown', onDocumentKeydown);
    }

    function readClassTheme() {
        classDark.value = !!rootRef.value?.closest('.dark');
    }

    /** Teleported surfaces leave the `.dark` subtree, so mirror it explicitly. */
    function watchClassTheme() {
        observer?.disconnect();
        observer = null;

        if (props.theme !== 'class' || typeof MutationObserver === 'undefined') return;

        readClassTheme();
        observer = new MutationObserver(readClassTheme);

        for (let node = rootRef.value; node; node = node.parentElement) {
            observer.observe(node, { attributes: true, attributeFilter: ['class'] });
        }
    }

    watch(open, (isOpen) => {
        if (!isOpen) {
            observer?.disconnect();
            removeDocumentListeners();
        } else if (props.mode === 'popover') {
            document.addEventListener('pointerdown', onDocumentPointerDown);
            document.addEventListener('keydown', onDocumentKeydown);
        }
    });

    watch(
        () => props.theme,
        () => {
            if (open.value) watchClassTheme();
        },
    );

    onBeforeUnmount(() => {
        observer?.disconnect();
        removeDocumentListeners();
    });

    /** `data-theme` of the in-tree root; CSS resolves `class` there. */
    const rootTheme = computed(() => (props.theme === 'auto' ? undefined : props.theme));

    /** `data-theme` of a teleported surface. */
    const surfaceTheme = computed(() => {
        if (props.theme !== 'class') return rootTheme.value;
        return classDark.value ? 'dark' : 'light';
    });

    return {
        open,
        openPicker,
        closePicker,
        togglePicker,
        returnFocus,
        onEscape,
        onFocusOut,
        rootTheme,
        surfaceTheme,
    };
}
