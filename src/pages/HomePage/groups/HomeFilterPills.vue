<script setup lang="ts">
import { useFluent } from "fluent-vue";
import { computed } from "vue";

import FilterPill from "@/components/FilterPill/FilterPill.vue";
import type { HomeSort } from "@/pages/HomePage/balances";
import { HOME_FILTER_LABEL_IDS, HOME_SORT_LABEL_IDS, type HomeFilter } from "@/pages/HomePage/filters";

/**
 * Collapsible row of sort and filter pills displayed above the `HomePage` group list while a filter is active.
 * Animates its height via CSS grid rows so the group list shifts smoothly instead of jumping.
 * Each pill opens the single-section sheet for its own option.
 */
export interface HomeFilterPillsProps {
  /** Active group-list filter. The row expands whenever this differs from `"all"`. */
  filter: HomeFilter;
  /** Active sort order. Displayed as an unselected pill because sort is a saved device preference. */
  sort: HomeSort;
}

const props = defineProps<HomeFilterPillsProps>();

const emit = defineEmits<{
  /** Requests opening the filter sheet focused on a single section. */
  openSheet: [mode: "filter" | "sort"];
}>();

const { $t } = useFluent();

const isActive = computed(() => props.filter !== "all");
</script>

<template>
  <div
    :class="[
      'grid transition-[grid-template-rows,opacity] duration-container ease-enter',
      isActive ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
    ]"
    data-testid="home-filter-pills"
  >
    <!-- Horizontal padding keeps focus outlines and pill tap areas visible inside the overflow clip. -->
    <div class="-mx-1 min-h-0 overflow-hidden px-1" :inert="isActive ? undefined : true">
      <div class="flex items-center gap-2 py-1.5">
        <FilterPill
          caret
          aria-haspopup="dialog"
          :aria-label="$t('home-sort-button', { sort: $t(HOME_SORT_LABEL_IDS[sort]) })"
          data-testid="home-sort-pill"
          @click="emit('openSheet', 'sort')"
        >
          {{ $t(HOME_SORT_LABEL_IDS[sort]) }}
        </FilterPill>
        <FilterPill
          caret
          :selected="isActive"
          aria-haspopup="dialog"
          :aria-label="$t('home-filter-pill', { filter: $t(HOME_FILTER_LABEL_IDS[filter]) })"
          data-testid="home-filter-pill"
          @click="emit('openSheet', 'filter')"
        >
          {{ $t(HOME_FILTER_LABEL_IDS[filter]) }}
        </FilterPill>
      </div>
    </div>
  </div>
</template>
