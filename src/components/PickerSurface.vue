<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';

defineOptions({ name: 'PickerSurface', inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        mode?: 'popover' | 'inline' | 'modal';
        open?: boolean;
        placement?: 'bottom' | 'top';
        theme?: 'auto' | 'light' | 'dark';
        dir?: 'ltr' | 'rtl';
        closeLabel?: string;
        label?: string;
    }>(),
    {
        mode: 'popover',
        open: false,
        placement: 'bottom',
        theme: 'auto',
        dir: undefined,
        closeLabel: 'Close',
        label: undefined,
    },
);

const emit = defineEmits<{ close: [] }>();

const dialogRef = ref<HTMLElement | null>(null);
let restoreFocusTo: HTMLElement | null = null;

function onBackdrop(event: PointerEvent) {
    if (event.target === event.currentTarget) emit('close');
}

function focusableElements(): HTMLElement[] {
    if (!dialogRef.value) return [];

    // Only what Tab can actually reach: the day grid uses a roving tabindex.
    return Array.from(
        dialogRef.value.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]',
        ),
    ).filter(
        (element) =>
            !element.hasAttribute('disabled') && element.getAttribute('tabindex') !== '-1',
    );
}

function onDialogKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        event.preventDefault();
        emit('close');
        return;
    }

    if (event.key !== 'Tab') return;

    const elements = focusableElements();
    if (elements.length === 0) return;

    const first = elements[0];
    const last = elements[elements.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
    }
}

let lockedOverflow = '';

function lockScroll() {
    if (typeof document === 'undefined') return;

    lockedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
}

function unlockScroll() {
    if (typeof document === 'undefined') return;

    document.body.style.overflow = lockedOverflow;
}

function onOpenChanged(isOpen: boolean) {
    if (props.mode !== 'modal') return;

    if (isOpen) {
        restoreFocusTo =
            typeof document !== 'undefined'
                ? (document.activeElement as HTMLElement | null)
                : null;
        lockScroll();
        nextTick(() => focusableElements()[0]?.focus());
    } else {
        unlockScroll();
        restoreFocusTo?.focus?.();
        restoreFocusTo = null;
    }
}

watch(() => props.open, onOpenChanged);

onBeforeUnmount(() => {
    if (props.mode === 'modal') unlockScroll();
});
</script>

<template>
    <template v-if="mode === 'inline'">
        <div v-bind="$attrs" class="jhg-inline" :dir="dir" :data-theme="theme === 'auto' ? undefined : theme">
            <slot />
        </div>
    </template>

    <Teleport v-else-if="mode === 'modal'" to="body">
        <Transition name="jhg-fade">
            <div v-if="open" class="jhg-overlay" @pointerdown="onBackdrop">
                <div
                    ref="dialogRef"
                    v-bind="$attrs"
                    class="jhg jhg-modal"
                    role="dialog"
                    aria-modal="true"
                    :dir="dir"
                    :aria-label="label"
                    :data-theme="theme === 'auto' ? undefined : theme"
                    @keydown="onDialogKeydown"
                >
                    <button
                        type="button"
                        class="jhg-modal-close"
                        :aria-label="closeLabel"
                        @click="emit('close')"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            aria-hidden="true"
                        >
                            <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                    </button>
                    <slot />
                </div>
            </div>
        </Transition>
    </Teleport>

    <Transition v-else name="jhg-pop">
        <div
            v-if="open"
            v-bind="$attrs"
            class="jhg-popover"
            :class="{ 'jhg-popover--top': placement === 'top' }"
            role="dialog"
            :dir="dir"
            :aria-label="label"
        >
            <slot />
        </div>
    </Transition>
</template>
