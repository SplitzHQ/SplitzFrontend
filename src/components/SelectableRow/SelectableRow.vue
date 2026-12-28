<script setup lang="ts">
import { PhCheckCircle, PhCircle } from "@phosphor-icons/vue";

import { LIST_ROW_CLASS } from "@/components/ListRow/list-row";

/**
 * Interactive row for multi-select lists. Pressing the row toggles its selection state.
 * Place `ListRowContent` or `TransactionItemContent` in the default slot; the trailing check mark is rendered here.
 * See `selectable-row.usage.ts`.
 */
export interface SelectableRowProps {
  /** Whether the row is currently selected. */
  selected: boolean;
  /** Prevents toggling when the item cannot be selected, such as a friend with a pending invite. */
  disabled?: boolean;
}

const { selected, disabled = false } = defineProps<SelectableRowProps>();

defineSlots<{
  /** Row body rendered before the check mark, usually `ListRowContent` or `TransactionItemContent`. */
  default: () => unknown;
}>();

const emit = defineEmits<{
  /** Fired when the user presses an enabled row. */
  toggle: [];
}>();

/*
 * Selected-state styles layered on top of `LIST_ROW_CLASS`.
 * `aria-pressed:` sorts after `hover:` and `active:` in Tailwind's variant order, so the brand fill overrides the
 * neutral row fills while selected. Reassigning `--base-text-primary` to `--base-text-brand` recolors the primary
 * title inside any slotted content without passing a prop down, leaving subtitles and amount colors unchanged.
 */
const SELECTED_STATE_CLASS = [
  "aria-pressed:bg-base-bg-brand-subtle aria-pressed:hover:bg-base-bg-brand_hover",
  "aria-pressed:active:bg-base-bg-brand_pressed",
  "aria-pressed:[--base-text-primary:var(--base-text-brand)]",
].join(" ");
</script>

<template>
  <!-- Keep the focus ring inset so clipping scroll containers do not cut it off. -->
  <button
    type="button"
    :class="[
      LIST_ROW_CLASS,
      SELECTED_STATE_CLASS,
      'text-left focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-60',
    ]"
    :aria-pressed="selected"
    :disabled="disabled"
    @click="emit('toggle')"
  >
    <slot />
    <span aria-hidden="true" class="relative size-6 shrink-0">
      <!-- Stack both icons in one box so they crossfade in place without shifting layout. -->
      <Transition
        enter-active-class="transition-opacity duration-hover-in ease-standard"
        leave-active-class="transition-opacity duration-hover-in ease-standard"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <PhCheckCircle
          v-if="selected"
          key="selected"
          weight="fill"
          class="absolute inset-0 size-6 text-base-fg-brand"
        />
        <PhCircle v-else key="unselected" class="absolute inset-0 size-6 text-base-text-quaternary" />
      </Transition>
    </span>
  </button>
</template>
