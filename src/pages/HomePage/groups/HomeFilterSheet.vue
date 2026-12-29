<script setup lang="ts">
import { PhArrowDownLeft, PhArrowUpRight, PhCircleHalf, PhSquaresFour } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, type Component } from "vue";

import { FILTER_PILL_STATE_CLASS } from "@/components/FilterPill/filter-pill";
import FilterPill from "@/components/FilterPill/FilterPill.vue";
import SButton from "@/components/SButton/SButton.vue";
import Sheet from "@/components/Sheet/Sheet.vue";
import { HOME_SORTS, type HomeSort } from "@/pages/HomePage/balances";
import { HOME_FILTER_LABEL_IDS, HOME_FILTERS, HOME_SORT_LABEL_IDS, type HomeFilter } from "@/pages/HomePage/filters";

/**
 * Bottom sheet for choosing the sort order and balance filter on `HomePage`.
 *
 * Modes:
 * - `"all"`: opened from the search filter button. Shows sort options first and filter tiles second, and stays open
 *   after a tap so the user can change both in one visit.
 * - `"filter"` or `"sort"`: opened from a pill above the list. Shows only that section and closes right after a tap.
 *
 * Every choice updates the list immediately. Because sort is a saved device preference, Clear in the full `"all"`
 * sheet resets only the filter; Clear in the `"sort"` sheet resets the sort to `"recent"`.
 */
export type HomeFilterSheetMode = "all" | "filter" | "sort";

export interface HomeFilterSheetProps {
  mode: HomeFilterSheetMode;
  /** Group count for each filter option so users can see empty buckets before tapping. */
  counts: Record<HomeFilter, number>;
}

const { mode, counts } = defineProps<HomeFilterSheetProps>();

const open = defineModel<boolean>("open", { required: true });
const filter = defineModel<HomeFilter>("filter", { required: true });
const sort = defineModel<HomeSort>("sort", { required: true });

const { $t } = useFluent();

/** Icons for each filter tile. The two debt filters match the amount colors used in group rows. */
const FILTER_TILE_ICONS: Record<HomeFilter, { class?: string; icon: Component }> = {
  all: { icon: PhSquaresFour },
  owe: { class: "text-base-text-error", icon: PhArrowUpRight },
  owed: { class: "text-base-text-success", icon: PhArrowDownLeft },
  unsettled: { icon: PhCircleHalf },
};

/** Fluent message IDs for the sheet heading in each mode. */
const SHEET_TITLE_LABEL_IDS: Record<HomeFilterSheetMode, string> = {
  all: "home-filter-sheet-title",
  filter: "home-filter-show",
  sort: "home-sort-title",
};

const sheetTitle = computed(() => $t(SHEET_TITLE_LABEL_IDS[mode]));

const showsSortSection = computed(() => mode !== "filter");
const showsFilterSection = computed(() => mode !== "sort");

/** The sort-only sheet clears the sort. The full and filter-only sheets clear only the filter. */
const canClear = computed(() => (mode === "sort" ? sort.value !== "recent" : filter.value !== "all"));

function handleClear(): void {
  if (mode === "sort") sort.value = "recent";
  else filter.value = "all";
}

function selectFilter(nextFilter: HomeFilter): void {
  filter.value = nextFilter;
  if (mode !== "all") open.value = false;
}

function selectSort(nextSort: HomeSort): void {
  sort.value = nextSort;
  if (mode !== "all") open.value = false;
}
</script>

<template>
  <!--
    The custom title row places Clear beside the heading, so `Sheet` receives `aria-label` instead of `title`.
    The full sheet stays open after each tap and keeps a screen-reader close button; single-section sheets close on tap.
  -->
  <Sheet
    v-model="open"
    :aria-label="sheetTitle"
    :detent="mode === 'all' ? 'large' : 'medium'"
    :show-close-button="mode === 'all'"
  >
    <!-- `pt-1.5` and `gap-4.5` match the built-in `Sheet` title spacing used by `NotificationPanel`. -->
    <div class="flex flex-col gap-4.5">
      <div data-sheet-handle class="flex min-h-8 touch-none items-center justify-between gap-3 pt-1.5">
        <h2 class="text-display-xs font-semibold text-base-text-primary">{{ sheetTitle }}</h2>
        <Transition
          enter-active-class="transition-opacity duration-state ease-enter"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-exit ease-exit"
          leave-to-class="opacity-0"
        >
          <SButton v-if="canClear" variant="secondary" size="sm" data-testid="home-filter-clear" @click="handleClear">
            {{ $t("home-filter-clear") }}
          </SButton>
        </Transition>
      </div>

      <div class="flex flex-col gap-8">
        <!-- Sort options always appear first. -->
        <section v-if="showsSortSection" class="flex flex-col gap-3">
          <h3 v-if="mode === 'all'" class="text-base font-semibold text-base-text-primary">
            {{ $t("home-sort-title") }}
          </h3>
          <div role="radiogroup" :aria-label="$t('home-sort-title')" class="flex flex-wrap gap-2">
            <FilterPill
              v-for="option in HOME_SORTS"
              :key="option"
              size="md"
              role="radio"
              :aria-checked="option === sort"
              :selected="option === sort"
              :data-sort="option"
              @click="selectSort(option)"
            >
              {{ $t(HOME_SORT_LABEL_IDS[option]) }}
            </FilterPill>
          </div>
        </section>

        <section v-if="showsFilterSection" class="flex flex-col gap-3">
          <h3 v-if="mode === 'all'" class="text-base font-semibold text-base-text-primary">
            {{ $t("home-filter-show") }}
          </h3>
          <!--
            Each tile places its label and icon on the top row and the count below, aligning the label and count along
            the left edge while keeping the icon in the top-right corner.
          -->
          <div role="radiogroup" :aria-label="$t('home-filter-show')" class="grid grid-cols-2 gap-2">
            <button
              v-for="option in HOME_FILTERS"
              :key="option"
              type="button"
              role="radio"
              :aria-checked="option === filter"
              :data-filter="option"
              :class="[
                'flex min-h-20 touch-manipulation flex-col items-start justify-between gap-2 rounded-2xl border p-3 text-left select-none',
                'transition-[color,background-color,border-color,scale] duration-state ease-standard active:scale-98',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-border-brand-solid',
                FILTER_PILL_STATE_CLASS[option === filter ? 'selected' : 'idle'],
              ]"
              @click="selectFilter(option)"
            >
              <span class="flex w-full items-start justify-between gap-2 text-sm font-medium">
                {{ $t(HOME_FILTER_LABEL_IDS[option]) }}
                <component
                  :is="FILTER_TILE_ICONS[option].icon"
                  aria-hidden="true"
                  :class="['shrink-0 icon-5', FILTER_TILE_ICONS[option].class]"
                />
              </span>
              <span class="text-display-xs font-semibold tabular-nums">{{ counts[option] }}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  </Sheet>
</template>
