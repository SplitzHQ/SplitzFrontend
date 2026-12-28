import { shallowRef } from "vue";

import type { HomeBalance, HomeGroupBalanceSummary, HomeSort } from "./balances";

/**
 * Filter options and labels for the `HomePage` group list.
 *
 * Rules for home filtering:
 * - Only one filter is active at a time (`"all"` disables filtering).
 * - Matching checks each of the current user's balances, so a multi-currency group can match both `"owed"` and `"owe"`.
 * - Filtering combines with the search keyword, while the total balance always reflects all groups.
 */

/** Filter options in the order displayed inside `HomeFilterSheet`. */
export const HOME_FILTERS = ["all", "unsettled", "owed", "owe"] as const;
export type HomeFilter = (typeof HOME_FILTERS)[number];

/**
 * Active group-list filter for the current app session.
 * Kept at module scope so the filter stays active when the user opens a group and returns, then resets on app restart.
 * Sort order behaves differently and persists in `localStorage`.
 */
export const activeHomeFilter = shallowRef<HomeFilter>("all");

/** Returns `true` when a group's balances for the current user satisfy `filter`. */
export function matchesHomeFilter(myBalances: readonly HomeBalance[], filter: HomeFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "unsettled":
      return myBalances.some(({ amount }) => amount !== 0);
    case "owed":
      return myBalances.some(({ amount }) => amount > 0);
    case "owe":
      return myBalances.some(({ amount }) => amount < 0);
  }
}

/** Counts how many groups match each `HomeFilter` option in one pass. */
export function countGroupsByFilter(
  groups: readonly Pick<HomeGroupBalanceSummary, "myBalances">[]
): Record<HomeFilter, number> {
  const counts: Record<HomeFilter, number> = {
    all: groups.length,
    owe: 0,
    owed: 0,
    unsettled: 0,
  };

  for (const { myBalances } of groups) {
    if (matchesHomeFilter(myBalances, "unsettled")) counts.unsettled += 1;
    if (matchesHomeFilter(myBalances, "owed")) counts.owed += 1;
    if (matchesHomeFilter(myBalances, "owe")) counts.owe += 1;
  }

  return counts;
}

/** Fluent message IDs for each `HomeFilter` option. */
export const HOME_FILTER_LABEL_IDS: Record<HomeFilter, string> = {
  all: "home-all-groups",
  owe: "home-filter-owe",
  owed: "home-filter-owed",
  unsettled: "home-filter-unsettled",
};

/** Fluent message IDs shown when an active filter hides every group. `"all"` never hides groups. */
export const HOME_FILTER_EMPTY_LABEL_IDS: Record<Exclude<HomeFilter, "all">, string> = {
  owe: "home-filter-empty-owe",
  owed: "home-filter-empty-owed",
  unsettled: "home-filter-empty-unsettled",
};

/** Fluent message IDs for each `HomeSort` option. */
export const HOME_SORT_LABEL_IDS: Record<HomeSort, string> = {
  amount: "home-sort-amount",
  name: "home-sort-name",
  recent: "home-sort-recent",
};
