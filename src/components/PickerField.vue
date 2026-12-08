<script setup lang="ts">
import { computed, ref } from 'vue';

defineOptions({ name: 'PickerField' });

const props = defineProps<{
    id?: string;
    label: string;
    value: string;
    placeholder: string;
    disabled?: boolean;
    invalid?: boolean;
    open: boolean;
    showClear: boolean;
    clearLabel: string;
}>();

const emit = defineEmits<{ toggle: []; clear: [] }>();

const element = ref<HTMLElement | null>(null);

// Screen readers should hear the chosen value, not only the field's purpose.
const accessibleName = computed(() => (props.value ? `${props.label}: ${props.value}` : props.label));

defineExpose({ element });
</script>

<template>
    <div v-if="$slots.trigger" ref="element" class="jhg-anchor">
        <slot name="trigger" />
    </div>

    <div v-else ref="element" class="jhg-field">
        <button
            :id="id || undefined"
            type="button"
            class="jhg-control jhg-trigger"
            :disabled="disabled"
            :aria-label="accessibleName"
            :aria-invalid="invalid ? 'true' : undefined"
            aria-haspopup="dialog"
            :aria-expanded="open ? 'true' : 'false'"
            @click="emit('toggle')"
        >
            <span class="jhg-value" dir="auto" :class="{ 'jhg-placeholder': !value }">
                {{ value || placeholder }}
            </span>
            <svg
                v-if="!showClear"
                class="jhg-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
        </button>

        <button
            v-if="showClear"
            type="button"
            class="jhg-clear"
            :aria-label="clearLabel"
            @click.stop="emit('clear')"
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
    </div>
</template>
