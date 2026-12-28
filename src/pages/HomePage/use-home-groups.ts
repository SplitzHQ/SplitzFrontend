import { useQuery, useQueryCache } from "@pinia/colada";
import { useLocalStorage } from "@vueuse/core";
import { computed, reactive, shallowRef } from "vue";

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
import { activeHomeFilter, countGroupsByFilter, matchesHomeFilter, type HomeFilter } from "./filters";

const HOME_SORT_STORAGE_KEY = "home-group-sort";
const GROUPS_QUERY_KEY = ["getGroups"] as const;

/** Top-level render state for `HomePage`. */
export type HomePageState = "ready" | "empty" | "loading" | "error";

/** Empty-result state when search or an active filter hides all groups. */
export type HomeNoResultsState =
  | { kind: "search"; keyword: string }
  | { kind: "filter"; filter: Exclude<HomeFilter, "all"> };

/**
 * Loads, filters, sorts, and summarizes groups and total balances for `HomePage`.
 * Persists the sort order in `localStorage` and keeps the active filter in memory for the session.
 */
export function useHomeGroups() {
  const userStore = useUserStore();
  const groupApi = new GroupApi(config);
  const queryCache = useQueryCache();

  const searchKeyword = shallowRef("");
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

  /** Most frequent open-balance currency across all groups, used as the preferred currency in `HomeTotalBalance`. */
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

  /**
   * Top-level page state. Keeps `"ready"` when cached groups exist so a failed background refresh
   * does not replace the visible list with an error notice.
   */
  const pageState = computed<HomePageState>(() => {
    if (hasGroups.value) return "ready";
    if (groupsQuery.value.status === "pending") return "loading";
    if (groupsQuery.value.status === "error") return "error";
    return "empty";
  });

  const isRetrying = computed(() => pageState.value === "error" && groupsAsyncStatus.value === "loading");

  /**
   * Explains why `visibleGroups` is empty while the user has groups.
   * Search takes precedence over filters and hides the total balance so the user can focus on finding a group.
   */
  const noResults = computed<HomeNoResultsState | null>(() => {
    if (!hasGroups.value || visibleGroups.value.length > 0) return null;
    if (trimmedKeyword.value !== "") return { keyword: trimmedKeyword.value, kind: "search" };
    if (selectedFilter.value !== "all") return { filter: selectedFilter.value, kind: "filter" };
    return null;
  });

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
    balances: reactive({
      primaryCurrency,
      totals: currencyTotals,
    }),
    filters: reactive({
      activeCount: activeFilterCount,
      clear: clearFilter,
      counts: filterCounts,
      isActive: isFilterActive,
      selected: selectedFilter,
      sort: selectedSort,
    }),
    isRetrying,
    noResults,
    pageState,
    refreshGroups,
    search: reactive({
      clear: clearSearch,
      keyword: searchKeyword,
    }),
    visibleGroups,
  };
}
