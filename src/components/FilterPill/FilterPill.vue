<script setup lang="ts">
import { PhCaretDown } from "@phosphor-icons/vue";

import { FILTER_PILL_STATE_CLASS, type FilterPillSize } from "./filter-pill";

/**
 * Rounded choice button for filtering or sorting a list. See `filter-pill.usage.ts`.
 *
 * Use `sm` in a row above a list to open a sheet for one filter or sort type.
 * Use `md` for individual options inside that sheet.
 * Both idle and selected states keep a 1px border so the pill size stays stable when toggled.
 */
export interface FilterPillProps {
  /** Highlights the pill as active: non-default value on a page, or current option inside a sheet. */
  selected?: boolean;
  /** Shows a trailing down caret to indicate that tapping opens a sheet. */
  caret?: boolean;
  /** `sm` for a row on a page; `md` for options inside a sheet. */
  size?: FilterPillSize;
}

const { selected = false, caret = false, size = "sm" } = defineProps<FilterPillProps>();
</script>

<template>
  <!--
    The pseudo-element expands the vertical tap target to 44px at both sizes.
    Press scale and color transitions use motion tokens so reduced motion disables them.
  -->
  <button
    type="button"
    :class="[
      'relative flex shrink-0 touch-manipulation items-center gap-1 rounded-full border text-sm font-medium whitespace-nowrap select-none',
      'transition-[color,background-color,border-color,scale] duration-state ease-standard active:scale-97',
      'after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2',
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-border-brand-solid',
      '[&_svg]:shrink-0 [&_svg]:icon-4',
      size === 'md' ? 'h-10 px-4' : ['h-8', caret ? 'pr-2.5 pl-3' : 'px-3'],
      FILTER_PILL_STATE_CLASS[selected ? 'selected' : 'idle'],
    ]"
  >
    <slot />
    <PhCaretDown v-if="caret" aria-hidden="true" />
  </button>
</template>
