import { useQuery, useQueryCache } from "@pinia/colada";
import { useLocalStorage } from "@vueuse/core";
import { computed, ref } from "vue";

import { GroupApi } from "@/backend";
import config from "@/backend/config";
import { useUserStore } from "@/stores/user";

import {
  findMostFrequentCurrency,
  HOME_SORTS,
  sortGroups,
  summarizeGroupBalances,
  summarizeTotalBalances,
  type HomeSort,
} from "./balances";

const HOME_SORT_STORAGE_KEY = "home-group-sort";
const GROUPS_QUERY_KEY = ["getGroups"] as const;

/**
 * Loads, filters, sorts, and summarizes groups and total balances for `HomePage`,
 * and persists the active sort mode.
 */
export function useHomeGroups() {
  const userStore = useUserStore();
  const groupApi = new GroupApi(config);
  const queryCache = useQueryCache();

  const searchKeyword = ref("");
  const trimmedKeyword = computed(() => searchKeyword.value.trim());

  const { asyncStatus: groupsAsyncStatus, state: groupsQuery } = useQuery({
    key: [...GROUPS_QUERY_KEY],
    query: () => groupApi.getGroups(),
  });

  const groups = computed(() => groupsQuery.value.data ?? []);

  const groupsWithBalanceSummary = computed(() =>
    groups.value.map((group) => summarizeGroupBalances(group, userStore.user?.id))
  );

  // Unknown or retired sort keys stored in localStorage fall back to "recent".
  const storedSort = useLocalStorage<string>(HOME_SORT_STORAGE_KEY, "recent");
  const selectedSort = computed<HomeSort>({
    get: () => HOME_SORTS.find((option) => option === storedSort.value) ?? "recent",
    set: (nextSort) => {
      storedSort.value = nextSort;
    },
  });

  /** Most frequent open-balance currency across groups, shared by `HomeTotalBalance` and `"amount"` sorting. */
  const primaryCurrency = computed(() =>
    findMostFrequentCurrency(sortGroups(groupsWithBalanceSummary.value, "recent"))
  );

  const currencyTotals = computed(() => summarizeTotalBalances(groupsWithBalanceSummary.value));

  const visibleGroups = computed(() => {
    const keyword = trimmedKeyword.value.toLowerCase();
    const matchingGroups = keyword
      ? groupsWithBalanceSummary.value.filter((group) => group.name.toLowerCase().includes(keyword))
      : groupsWithBalanceSummary.value;
    return sortGroups(matchingGroups, selectedSort.value);
  });

  // Check unfiltered `groups` so an unmatched search renders `HomeNoResults` instead of `HomeEmptyState`.
  const hasGroups = computed(() => groups.value.length > 0);
  const showNoResults = computed(() => hasGroups.value && visibleGroups.value.length === 0);
  const showEmptyState = computed(() => groupsQuery.value.status === "success" && !hasGroups.value);
  const showLoadingState = computed(() => groupsQuery.value.status === "pending");
  // Keep cached group rows visible if a background refresh fails.
  const showErrorState = computed(() => groupsQuery.value.status === "error" && !hasGroups.value);
  const isRetrying = computed(() => showErrorState.value && groupsAsyncStatus.value === "loading");

  /** Invalidates the cached group list query to trigger a fresh fetch. */
  async function refreshGroups(): Promise<void> {
    await queryCache.invalidateQueries({ exact: true, key: [...GROUPS_QUERY_KEY] });
  }

  return {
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
  };
}
