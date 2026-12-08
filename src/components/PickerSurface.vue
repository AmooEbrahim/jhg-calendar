<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

defineOptions({ name: 'PickerSurface', inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        mode?: 'popover' | 'inline' | 'modal';
        open?: boolean;
        placement?: 'bottom' | 'top';
        popoverStyle?: Record<string, string>;
        theme?: string;
        dir?: 'ltr' | 'rtl';
        size?: 'sm' | 'md' | 'lg';
        teleport?: boolean;
        animated?: boolean;
        modalClass?: string | string[] | Record<string, boolean>;
        closeLabel?: string;
        label?: string;
    }>(),
    {
        mode: 'popover',
        open: false,
        placement: 'bottom',
        popoverStyle: undefined,
        theme: undefined,
        dir: undefined,
        size: 'md',
        teleport: false,
        animated: true,
        modalClass: undefined,
        closeLabel: 'Close',
        label: undefined,
    },
);

const emit = defineEmits<{ close: [] }>();

const dialogRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
// Teleports render on the client only, which keeps SSR hydration clean.
const mounted = ref(false);

// Close on click, after the browser has moved focus, and only if the press
// began on the backdrop (not a drag that started inside the dialog).
let pressedBackdrop = false;

function onBackdropPress(event: PointerEvent) {
    pressedBackdrop = event.target === event.currentTarget;
}

function onBackdropClick(event: MouseEvent) {
    if (pressedBackdrop && event.target === event.currentTarget) emit('close');
    pressedBackdrop = false;
}

/** Only what Tab can actually reach: the day grid uses a roving tabindex. */
function focusableElements(container: HTMLElement | null): HTMLElement[] {
    if (!container) return [];

    return Array.from(
        container.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]',
        ),
    ).filter(
        (element) =>
            !element.hasAttribute('disabled') && element.getAttribute('tabindex') !== '-1',
    );
}

function onKeydown(event: KeyboardEvent) {
    const modal = props.mode === 'modal';

    if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        emit('close');
        return;
    }

    // An in-place popover keeps the natural tab order.
    if (event.key !== 'Tab' || (!modal && !props.teleport)) return;

    const elements = focusableElements(modal ? dialogRef.value : popoverRef.value);
    const first = elements[0];
    const last = elements[elements.length - 1];
    // Focus may rest on the surface or a `tabindex="-1"` control, so look for
    // anything left in the direction of travel instead of comparing with the ends.
    const direction = event.shiftKey
        ? Node.DOCUMENT_POSITION_PRECEDING
        : Node.DOCUMENT_POSITION_FOLLOWING;
    const current = document.activeElement;
    const leaving =
        !!current &&
        !elements.some(
            (element) => element !== current && current.compareDocumentPosition(element) & direction,
        );

    if (!leaving) return;

    event.preventDefault();

    if (modal) {
        (event.shiftKey ? last : first)?.focus();
    } else {
        // A teleported popover sits at the end of <body>: return to the field.
        emit('close');
    }
}

let locked = false;
let lockedOverflow = '';

function lockScroll() {
    if (locked || typeof document === 'undefined') return;

    locked = true;
    lockedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
}

function unlockScroll() {
    if (!locked) return;

    locked = false;
    document.body.style.overflow = lockedOverflow;
}

watch(
    () => props.open,
    (isOpen) => {
        if (props.mode !== 'modal') return;

        if (isOpen) {
            lockScroll();
            nextTick(() => focusableElements(dialogRef.value)[0]?.focus());
        } else {
            unlockScroll();
        }
    },
);

onMounted(() => {
    mounted.value = true;
});

onBeforeUnmount(unlockScroll);

defineExpose({ element: () => popoverRef.value ?? dialogRef.value });
</script>

<template>
    <template v-if="mode === 'inline'">
        <div v-bind="$attrs" class="jhg-inline" :dir="dir">
            <slot />
        </div>
    </template>

    <template v-else-if="mode === 'modal'">
        <Teleport v-if="mounted" to="body">
            <Transition name="jhg-fade" :css="animated">
                <div
                    v-if="open"
                    class="jhg-overlay"
                    @pointerdown="onBackdropPress"
                    @click="onBackdropClick"
                >
                    <div
                        ref="dialogRef"
                        v-bind="$attrs"
                        class="jhg jhg-modal"
                        :class="modalClass"
                        role="dialog"
                        aria-modal="true"
                        tabindex="-1"
                        :dir="dir"
                        :aria-label="label"
                        :data-theme="theme"
                        @keydown="onKeydown"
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
    </template>

    <template v-else-if="mounted || !teleport">
        <Teleport to="body" :disabled="!teleport">
            <Transition name="jhg-pop" :css="animated">
                <!-- tabindex="-1" keeps focus (and so Escape) inside on blank clicks. -->
                <div
                    v-if="open"
                    ref="popoverRef"
                    v-bind="$attrs"
                    class="jhg-popover"
                    :class="[
                        { 'jhg-popover--top': placement === 'top' },
                        teleport ? ['jhg', `jhg--${size}`, 'jhg-popover--teleported'] : [],
                    ]"
                    :style="popoverStyle"
                    :data-theme="teleport ? theme : undefined"
                    role="dialog"
                    tabindex="-1"
                    :dir="dir"
                    :aria-label="label"
                    @keydown="onKeydown"
                >
                    <slot />
                </div>
            </Transition>
        </Teleport>
    </template>
</template>
