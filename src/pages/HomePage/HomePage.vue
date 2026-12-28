<script setup lang="ts">
import { PhPlus } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, shallowRef, useTemplateRef } from "vue";
import { useRouter } from "vue-router";

import HomeHeader from "@/components/Header/Mobile/Home/HomeHeader.vue";
import Layout from "@/components/Layout/Layout.vue";
import Notice from "@/components/Notice/Notice.vue";
import SButton from "@/components/SButton/SButton.vue";
import SIconButton from "@/components/SButton/SIconButton.vue";
import { useStatusBarTopColor } from "@/libs/status-bar-color";
import { useLoadFeedback } from "@/libs/use-load-feedback";
import HomeEmptyState from "@/pages/HomePage/empty-state/HomeEmptyState.vue";
import { HOME_FILTER_EMPTY_LABEL_IDS } from "@/pages/HomePage/filters";
import HomeFilterPills from "@/pages/HomePage/groups/HomeFilterPills.vue";
import HomeFilterSheet, { type HomeFilterSheetMode } from "@/pages/HomePage/groups/HomeFilterSheet.vue";
import HomeGroupList from "@/pages/HomePage/groups/HomeGroupList.vue";
import HomeGroupsSkeleton from "@/pages/HomePage/groups/HomeGroupsSkeleton.vue";
import HomeNoResults from "@/pages/HomePage/groups/HomeNoResults.vue";
import HomeTotalBalance from "@/pages/HomePage/groups/HomeTotalBalance.vue";
import { useRouterHistoryStore } from "@/stores/routing-history";

import { useHomeGroups } from "./use-home-groups";

useStatusBarTopColor("--base-bg-secondary_alt");

const { $t } = useFluent();
const router = useRouter();
const routerHistoryStore = useRouterHistoryStore();

const { balances, filters, isRetrying, noResults, pageState, refreshGroups, search, visibleGroups } = useHomeGroups();

const isFilterSheetOpen = shallowRef(false);
const filterSheetMode = shallowRef<HomeFilterSheetMode>("all");

/** Opens the filter sheet in full mode from the search bar, or focused on one section from a pill. */
function openFilterSheet(mode: HomeFilterSheetMode): void {
  filterSheetMode.value = mode;
  isFilterSheetOpen.value = true;
}

/** Resolved message and reset action shown when search or filtering hides all groups. */
const noResultsBanner = computed(() => {
  const state = noResults.value;
  if (!state) return null;
  if (state.kind === "search") {
    return {
      clear: search.clear,
      clearLabel: $t("home-button-clear-search"),
      description: $t("home-no-results-description"),
      kind: "search" as const,
      title: $t("home-no-results-title", { keyword: state.keyword }),
    };
  }
  return {
    clear: filters.clear,
    clearLabel: $t("home-button-clear-filter"),
    kind: "filter" as const,
    title: $t(HOME_FILTER_EMPTY_LABEL_IDS[state.filter]),
  };
});

const content = useTemplateRef<HTMLElement>("content");
const { announcement, retry } = useLoadFeedback({
  content,
  messages: {
    failed: () => $t("home-error-loading-groups"),
    loaded: () => $t("home-status-loaded"),
    loading: () => $t("home-status-loading"),
  },
  phase: () =>
    pageState.value === "loading" || isRetrying.value ? "loading" : pageState.value === "error" ? "failed" : "ready",
});

/**
 * Skips waiting for child CSS transitions when an empty-result block unmounts.
 * Without a `@leave` callback that calls `done`, Vue waits on transition styles inside the block, which leaves the
 * empty state briefly stacked above returning group rows.
 */
function leaveImmediately(_el: Element, done: () => void): void {
  done();
}

function navigateToAddExpense(): void {
  routerHistoryStore.takeSnapshot();
  void router.push({ name: "newExpense" });
}

function navigateToCreateGroup(): void {
  routerHistoryStore.takeSnapshot();
  void router.push({ name: "createGroup" });
}
</script>

<template>
  <Layout>
    <template #header>
      <HomeHeader v-model="search.keyword" :filter-count="filters.activeCount" @open-filter="openFilterSheet('all')" />
    </template>

    <template #default="layoutAttrs">
      <div v-bind="layoutAttrs" class="flex flex-col">
        <!--
          Floating button to record a new expense. Hidden when the user has no groups because `HomeEmptyState` shows
          its own primary action. Kept visible during the initial load so returning users do not see it pop in late.
        -->
        <Transition
          enter-active-class="transition-opacity duration-state ease-enter"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-exit ease-exit"
          leave-to-class="opacity-0"
        >
          <SIconButton
            v-if="pageState !== 'empty'"
            variant="primary"
            size="xl"
            class="fixed right-safe-5 bottom-safe-12 z-10"
            :aria-label="$t('home-button-record-expense')"
            @click="navigateToAddExpense"
          >
            <PhPlus />
          </SIconButton>
        </Transition>

        <!-- Renders inside a portal, so its position here does not affect page flow. -->
        <HomeFilterSheet
          v-model:open="isFilterSheetOpen"
          v-model:filter="filters.selected"
          v-model:sort="filters.sort"
          :mode="filterSheetMode"
          :counts="filters.counts"
        />

        <p role="status" class="sr-only">{{ noResultsBanner?.title ?? "" }}</p>
        <p role="status" class="sr-only">{{ announcement }}</p>

        <!--
          Focus fallback target when a successful retry unmounts the focused retry button. Grows to the bottom of the
          page so `HomeEmptyState` can center its content in the remaining space.
        -->
        <div ref="content" tabindex="-1" class="flex grow flex-col outline-none">
          <Transition
            enter-active-class="transition-opacity duration-state ease-enter"
            enter-from-class="opacity-0"
            enter-to-class="opacity-100"
          >
            <!-- `pb-28` keeps the last row clear of the floating `+` button. -->
            <div
              v-if="pageState === 'ready'"
              class="flex flex-col pb-28"
              :class="noResultsBanner?.kind === 'search' ? 'gap-1 pt-3' : 'pt-4'"
            >
              <Transition
                enter-active-class="transition-opacity duration-state ease-enter"
                enter-from-class="opacity-0"
                @leave="leaveImmediately"
              >
                <HomeNoResults
                  v-if="noResultsBanner?.kind === 'search'"
                  kind="search"
                  :title="noResultsBanner.title"
                  :description="noResultsBanner.description"
                  :clear-label="noResultsBanner.clearLabel"
                  @clear="noResultsBanner.clear"
                />
              </Transition>

              <!--
                Total balance always reflects all groups and stays visible while filtering.
                The pill row expands under the total only while a filter is active.
              -->
              <template v-if="noResultsBanner?.kind !== 'search'">
                <div class="pb-3">
                  <HomeTotalBalance :totals="balances.totals" :primary-currency="balances.primaryCurrency" />
                </div>

                <HomeFilterPills :filter="filters.selected" :sort="filters.sort" @open-sheet="openFilterSheet" />

                <Transition
                  enter-active-class="transition-opacity duration-state ease-enter"
                  enter-from-class="opacity-0"
                  @leave="leaveImmediately"
                >
                  <HomeNoResults
                    v-if="noResultsBanner?.kind === 'filter'"
                    kind="filter"
                    :title="noResultsBanner.title"
                    :clear-label="noResultsBanner.clearLabel"
                    @clear="noResultsBanner.clear"
                  />
                </Transition>
              </template>

              <HomeGroupList
                :groups="visibleGroups"
                :show-create-group="!filters.isActive"
                @create-group="routerHistoryStore.takeSnapshot()"
              />
            </div>

            <HomeEmptyState
              v-else-if="pageState === 'empty'"
              @add-expense="navigateToAddExpense"
              @create-group="navigateToCreateGroup"
            />

            <HomeGroupsSkeleton v-else-if="pageState === 'loading'" />

            <div v-else-if="pageState === 'error'" class="pt-3">
              <Notice tone="error" announce data-testid="home-load-error">
                <p>{{ $t("home-error-loading-groups") }}</p>
                <template #action>
                  <SButton variant="outline" size="sm" :loading="isRetrying" @click="retry(refreshGroups)">
                    {{ $t("home-error-retry") }}
                  </SButton>
                </template>
              </Notice>
            </div>
          </Transition>
        </div>
      </div>
    </template>
  </Layout>
</template>
