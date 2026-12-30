<script setup lang="ts">
import { PhMagnifyingGlass, PhSlidersHorizontal } from "@phosphor-icons/vue";

import SButton from "@/components/SButton/SButton.vue";

/**
 * Empty-result message shown on `HomePage` when search or filtering hides all groups.
 * Distinct from `HomeEmptyState`, which appears when the user has no groups at all.
 */
export interface HomeNoResultsProps {
  /** `"search"` when a search query matches nothing; `"filter"` when the active filter alone hides all groups. */
  kind: "search" | "filter";
  /** Main message describing the empty result. */
  title: string;
  /** Optional supporting line below the title. */
  description?: string;
  /** Label for the button that clears the search or filter. */
  clearLabel: string;
}

const { kind } = defineProps<HomeNoResultsProps>();

const emit = defineEmits<{
  clear: [];
}>();
</script>

<template>
  <div class="flex flex-col items-center gap-4 py-8 text-center">
    <div class="flex w-full flex-col items-center gap-1">
      <span class="mb-2 flex size-12 items-center justify-center rounded-2xl bg-comp-empty-state-icon-bg">
        <component
          :is="kind === 'search' ? PhMagnifyingGlass : PhSlidersHorizontal"
          weight="duotone"
          class="size-6 text-base-text-brand"
          aria-hidden="true"
        />
      </span>
      <!-- Break long unbroken keywords so they stay within the page width. -->
      <h2 class="w-full text-base font-semibold wrap-anywhere text-base-text-primary">
        {{ title }}
      </h2>
      <p v-if="description" class="text-sm text-base-text-secondary">{{ description }}</p>
    </div>

    <SButton variant="secondary" size="md" data-testid="home-no-results-clear" @click="emit('clear')">
      {{ clearLabel }}
    </SButton>
  </div>
</template>
