<script setup lang="ts">
import { PhPlus } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, useTemplateRef } from "vue";
import { useRouter } from "vue-router";

import Layout from "@/components/Layout/Layout.vue";
import Notice from "@/components/Notice/Notice.vue";
import SButton from "@/components/SButton/SButton.vue";
import SIconButton from "@/components/SButton/SIconButton.vue";
import { useStatusBarTopColor } from "@/libs/status-bar-color";
import { useLoadFeedback } from "@/libs/use-load-feedback";
import HomeEmptyState from "@/pages/HomePage/empty-state/HomeEmptyState.vue";
import HomeGroupList from "@/pages/HomePage/groups/HomeGroupList.vue";
import HomeGroupsSkeleton from "@/pages/HomePage/groups/HomeGroupsSkeleton.vue";
import HomeNoResults from "@/pages/HomePage/groups/HomeNoResults.vue";
import HomeSortButton from "@/pages/HomePage/groups/HomeSortButton.vue";
import HomeTotalBalance from "@/pages/HomePage/groups/HomeTotalBalance.vue";
import HomeHeader from "@/pages/HomePage/header/HomeHeader.vue";
import { useRouterHistoryStore } from "@/stores/routing-history";
import { useUserStore } from "@/stores/user";

import { useHomeGroups } from "./use-home-groups";

useStatusBarTopColor("--base-bg-secondary_alt");

const { $t } = useFluent();
const router = useRouter();
const routerHistoryStore = useRouterHistoryStore();
const userStore = useUserStore();

/** The empty state offers Record new expense only with a friend, because the next page lists only groups and friends. */
const hasFriends = computed(() => (userStore.user?.friends?.length ?? 0) > 0);

const {
  currencyTotals,
  hasGroups,
  isRetrying,
  primaryCurrency,
  refreshGroups,
  searchKeyword,
  selectedSort,
  showEmptyState,
  showErrorState,
  showLoadingState,
  showNoResults,
  trimmedKeyword,
  visibleGroups,
} = useHomeGroups();

const content = useTemplateRef<HTMLElement>("content");
const { announcement, retry } = useLoadFeedback({
  content,
  messages: {
    failed: () => $t("home-error-loading-groups"),
    loaded: () => $t("home-status-loaded"),
    loading: () => $t("home-status-loading"),
  },
  phase: () => (showLoadingState.value || isRetrying.value ? "loading" : showErrorState.value ? "failed" : "ready"),
});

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
      <HomeHeader v-model="searchKeyword" />
    </template>

    <template #default="layoutAttrs">
      <div v-bind="layoutAttrs" class="flex flex-col">
        <!--
          The floating button records an expense. A person with no groups does not get it: the empty state has its own
          main button, and with no friends the next page has nobody to pick. The button shows during the first load, so
          it does not appear late for a person who has groups. It fades out when the load finds no group.
        -->
        <Transition
          enter-active-class="transition-opacity duration-state ease-enter"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-exit ease-exit"
          leave-to-class="opacity-0"
        >
          <SIconButton
            v-if="!showEmptyState"
            variant="primary"
            size="xl"
            class="fixed right-safe-5 bottom-safe-12 z-10"
            :aria-label="$t('home-button-record-expense')"
            @click="navigateToAddExpense"
          >
            <PhPlus />
          </SIconButton>
        </Transition>

        <p role="status" class="sr-only">
          {{ showNoResults ? $t("home-no-results-title", { keyword: trimmedKeyword }) : "" }}
        </p>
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
            <!--
              `pb-28` clears the floating `+` button; `pt-4` above and `pb-3` below `HomeTotalBalance` optically center
              spacing against the 32px-tall `HomeSortButton` row.
            -->
            <div v-if="hasGroups" class="flex flex-col pb-28" :class="showNoResults ? 'gap-1 pt-3' : 'pt-4'">
              <Transition
                enter-active-class="transition-opacity duration-state ease-enter"
                enter-from-class="opacity-0"
              >
                <HomeNoResults v-if="showNoResults" :keyword="trimmedKeyword" @clear="searchKeyword = ''" />
              </Transition>

              <template v-if="!showNoResults">
                <div class="pb-3">
                  <HomeTotalBalance :totals="currencyTotals" :primary-currency="primaryCurrency" />
                </div>
                <div class="flex min-h-8 items-center">
                  <HomeSortButton v-model="selectedSort" />
                </div>
              </template>

              <HomeGroupList :groups="visibleGroups" @create-group="routerHistoryStore.takeSnapshot()" />
            </div>

            <HomeEmptyState
              v-else-if="showEmptyState"
              :has-friends="hasFriends"
              @add-expense="navigateToAddExpense"
              @create-group="navigateToCreateGroup"
            />

            <HomeGroupsSkeleton v-else-if="showLoadingState" />

            <div v-else-if="showErrorState" class="pt-3">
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
