<script setup lang="ts">
import { LIST_ROW_TEXT } from "./list-row";

/**
 * Inner layout for a list row: leading icon or avatar, primary title, optional subtitle lines, and trailing content.
 * Renders as a fragment, so the parent element must provide the flex row (such as a link or button with
 * `LIST_ROW_CLASS`). See `list-row.usage.ts`.
 */
export interface ListRowContentProps {
  /** Primary row label. Truncates to one line with an ellipsis. */
  title: string;
  /** Single supporting line under the title. Overridden when the `subtitle` slot is provided. */
  subtitle?: string;
}

const { title, subtitle } = defineProps<ListRowContentProps>();

defineSlots<{
  /** Leading tile or avatar. Sizes are defined in `list-row.usage.ts`. */
  leading?: () => unknown;
  /** Custom lines under the title, such as a direction label paired with `AmountChip`. Replaces `subtitle`. */
  subtitle?: () => unknown;
  /** Trailing content at the end of the row, such as a balance stack or a selection check mark. */
  trailing?: () => unknown;
}>();
</script>

<template>
  <slot name="leading" />
  <div class="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
    <p :class="['truncate', LIST_ROW_TEXT.title]">{{ title }}</p>
    <slot name="subtitle">
      <p v-if="subtitle" :class="['truncate', LIST_ROW_TEXT.subtitle]">{{ subtitle }}</p>
    </slot>
  </div>
  <slot name="trailing" />
</template>
