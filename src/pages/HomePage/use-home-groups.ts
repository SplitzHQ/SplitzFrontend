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
import { activeHomeFilter, countGroupsByFilter, matchesHomeFilter } from "./filters";

const HOME_SORT_STORAGE_KEY = "home-group-sort";
const GROUPS_QUERY_KEY = ["getGroups"] as const;

/**
 * Loads, filters, sorts, and summarizes groups and total balances for `HomePage`.
 * Persists the sort order in `localStorage` and keeps the active filter in memory for the session.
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

  // Unknown or retired sort keys (such as `"unsettled"`) stored in localStorage fall back to `"recent"`.
  const storedSort = useLocalStorage<string>(HOME_SORT_STORAGE_KEY, "recent");
  const selectedSort = computed<HomeSort>({
    get: () => HOME_SORTS.find((option) => option === storedSort.value) ?? "recent",
    set: (nextSort) => {
      storedSort.value = nextSort;
    },
  });

  const selectedFilter = activeHomeFilter;
  const isFilterActive = computed(() => selectedFilter.value !== "all");
  const activeFilterCount = computed(() => (isFilterActive.value ? 1 : 0));

  /** Most frequent open-balance currency across all groups, shared by `HomeTotalBalance` and `"amount"` sorting. */
  const primaryCurrency = computed(() =>
    findMostFrequentCurrency(sortGroups(groupsWithBalanceSummary.value, "recent"))
  );

  const currencyTotals = computed(() => summarizeTotalBalances(groupsWithBalanceSummary.value));

  /** Group counts per filter option, calculated across all groups so search text does not alter tile counts. */
  const filterCounts = computed(() => countGroupsByFilter(groupsWithBalanceSummary.value));

  const visibleGroups = computed(() => {
    const keyword = trimmedKeyword.value.toLowerCase();
    const matchingGroups = groupsWithBalanceSummary.value.filter(
      (group) =>
        matchesHomeFilter(group.myBalances, selectedFilter.value) &&
        (!keyword || group.name.toLowerCase().includes(keyword))
    );
    return sortGroups(matchingGroups, selectedSort.value);
  });

  // Check unfiltered `groups` so empty search or filter results do not show the new-user empty state.
  const hasGroups = computed(() => groups.value.length > 0);
  /** Search returned zero matches. Hides the total balance and filter pills because the user is looking for one group. */
  const showSearchNoResults = computed(
    () => hasGroups.value && trimmedKeyword.value !== "" && visibleGroups.value.length === 0
  );
  /** Active filter alone hid every group. Keeps the total balance and filter pills visible so the user can adjust them. */
  const showFilterNoResults = computed(
    () => hasGroups.value && !showSearchNoResults.value && visibleGroups.value.length === 0
  );
  const showEmptyState = computed(() => groupsQuery.value.status === "success" && !hasGroups.value);
  const showLoadingState = computed(() => groupsQuery.value.status === "pending");
  // Keep cached group rows visible if a background refresh fails.
  const showErrorState = computed(() => groupsQuery.value.status === "error" && !hasGroups.value);
  const isRetrying = computed(() => showErrorState.value && groupsAsyncStatus.value === "loading");

  /** Invalidates the cached group list query to trigger a fresh fetch. */
  async function refreshGroups(): Promise<void> {
    await queryCache.invalidateQueries({ exact: true, key: [...GROUPS_QUERY_KEY] });
  }

  /** Resets the active filter back to `"all"`. */
  function clearFilter(): void {
    selectedFilter.value = "all";
  }

  /** Clears the current search query. */
  function clearSearch(): void {
    searchKeyword.value = "";
  }

  return {
    activeFilterCount,
    clearFilter,
    clearSearch,
    currencyTotals,
    filterCounts,
    hasGroups,
    isFilterActive,
    isRetrying,
    primaryCurrency,
    refreshGroups,
    searchKeyword,
    selectedFilter,
    selectedSort,
    showEmptyState,
    showErrorState,
    showFilterNoResults,
    showLoadingState,
    showSearchNoResults,
    trimmedKeyword,
    visibleGroups,
  };
}
