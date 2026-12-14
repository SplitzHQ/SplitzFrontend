/**
 * Balance aggregation, settlement state, and group sorting helpers for the home page.
 * Splitz keeps each currency separate rather than converting across currencies.
 */
import type { GroupDto } from "@/backend";

/** Single-currency balance for the current user. Positive is owed to the user; negative is owed by the user. */
export interface HomeBalance {
  amount: number;
  currency: string;
}

/**
 * Settlement status for a group row on the home page:
 * - `"none"`: the group has no recorded expenses.
 * - `"all"`: every member in the group is settled at zero.
 * - `"you"`: the current user is settled, while other members still have open balances.
 * - `null`: the current user has a non-zero balance, so the row shows currency amounts.
 */
export type GroupSettlementState = "none" | "all" | "you" | null;

/** Minimal group balance fields needed to sort and summarize a home-page group. */
export interface HomeGroupBalanceSummary {
  name: string;
  lastActivityTime: Date;
  /** Current user's parsed balances in this group (may include zero-valued entries). */
  myBalances: readonly HomeBalance[];
  settlementState: GroupSettlementState;
}

/** Full group record enriched with the current user's split balances and settlement state. */
export interface HomeGroupSummary extends GroupDto, HomeGroupBalanceSummary {
  owedByMeBalances: readonly HomeBalance[];
  owedToMeBalances: readonly HomeBalance[];
}

/** Group-list sort options in the order shown in `HomeSortButton`. */
export const HOME_SORTS = ["recent", "unsettled", "amount", "name"] as const;
export type HomeSort = (typeof HOME_SORTS)[number];

/**
 * Returns the settlement state for a group.
 *
 * @param transactionCount - Total expenses recorded in the group.
 * @param myBalances - Current user's parsed balances in the group.
 * @param groupBalances - Raw decimal balance strings for all members from the backend.
 */
export function getGroupSettlementState(
  transactionCount: number,
  myBalances: readonly HomeBalance[],
  groupBalances: readonly { balance: string }[]
): GroupSettlementState {
  if (transactionCount === 0) return "none";
  if (myBalances.some(({ amount }) => amount !== 0)) return null;
  // Parse numerically so "0", "0.00", and "-0" all count as zero.
  return groupBalances.every(({ balance }) => Number.parseFloat(balance) === 0) ? "all" : "you";
}

/**
 * Enriches a backend `GroupDto` with the current user's parsed balances and settlement state.
 *
 * @param group - Raw group payload from `GroupApi.getGroups`.
 * @param currentUserId - ID of the signed-in user, if loaded.
 */
export function summarizeGroupBalances(group: GroupDto, currentUserId: string | undefined): HomeGroupSummary {
  const myBalances: HomeBalance[] = group.balances
    .filter((entry) => entry.user.id === currentUserId)
    .map((entry) => ({
      amount: Number.parseFloat(entry.balance),
      currency: entry.currency,
    }));
  const owedByMeBalances = myBalances.filter((entry) => entry.amount < 0);
  const owedToMeBalances = myBalances.filter((entry) => entry.amount > 0);
  const settlementState = getGroupSettlementState(group.transactionCount, myBalances, group.balances);

  return {
    ...group,
    myBalances,
    owedByMeBalances,
    owedToMeBalances,
    settlementState,
  };
}

/**
 * Sums the current user's balances across groups into one numeric total per currency.
 *
 * @param groups - Group balance summaries containing the current user's parsed balances.
 */
export function summarizeTotalBalances(groups: readonly Pick<HomeGroupBalanceSummary, "myBalances">[]): HomeBalance[] {
  const totalsByCurrency = new Map<string, HomeBalance>();
  for (const { myBalances } of groups) {
    for (const { amount, currency } of myBalances) {
      const existing = totalsByCurrency.get(currency);
      if (existing) {
        existing.amount += amount;
      } else {
        totalsByCurrency.set(currency, { amount, currency });
      }
    }
  }
  return [...totalsByCurrency.values()];
}

/**
 * Returns the currency with a non-zero balance in the most groups.
 *
 * Ties keep the first currency seen, so passing groups sorted by recent activity breaks ties by recency.
 */
export function findMostFrequentCurrency(
  groups: readonly Pick<HomeGroupBalanceSummary, "myBalances">[]
): string | undefined {
  const groupCountByCurrency = new Map<string, number>();
  for (const { myBalances } of groups) {
    // Count each currency once per group, even if the group contains multiple rows for it.
    const openCurrencies = new Set(myBalances.filter(({ amount }) => amount !== 0).map(({ currency }) => currency));
    for (const currency of openCurrencies) {
      groupCountByCurrency.set(currency, (groupCountByCurrency.get(currency) ?? 0) + 1);
    }
  }
  let topCurrency: string | undefined;
  let topGroupCount = 0;
  for (const [currency, count] of groupCountByCurrency) {
    if (count > topGroupCount) {
      topCurrency = currency;
      topGroupCount = count;
    }
  }
  return topCurrency;
}

/** Returns the total balance in `preferredCurrency`, or falls back to the total with the largest absolute amount. */
export function getPrimaryCurrencyTotalBalance(
  totals: readonly HomeBalance[],
  preferredCurrency: string | undefined
): HomeBalance | undefined {
  if (preferredCurrency) {
    const preferredTotal = totals.find(({ currency }) => currency === preferredCurrency);
    if (preferredTotal) return preferredTotal;
  }
  let largestTotal: HomeBalance | undefined;
  for (const total of totals) {
    if (!largestTotal || Math.abs(total.amount) > Math.abs(largestTotal.amount)) {
      largestTotal = total;
    }
  }
  return largestTotal;
}

/**
 * Returns a sort key for `"amount"` sorting (higher sorts first):
 * - `> 0`: absolute balance in `primaryCurrency`
 * - `0`: open balance only in non-primary currencies
 * - `-1`: no open balance (settled)
 */
function getAmountSortKey(balances: readonly HomeBalance[], primaryCurrency: string | undefined): number {
  const nonZeroBalances = balances.filter(({ amount }) => amount !== 0);
  if (nonZeroBalances.length === 0) return -1;
  const primaryBalance = nonZeroBalances.find(({ currency }) => currency === primaryCurrency);
  return primaryBalance ? Math.abs(primaryBalance.amount) : 0;
}

const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Returns a sorted copy of `groups`, using recent activity to break ties. */
export function sortGroups<T extends HomeGroupBalanceSummary>(groups: readonly T[], sort: HomeSort): T[] {
  const byRecency = [...groups].sort((a, b) => b.lastActivityTime.getTime() - a.lastActivityTime.getTime());

  switch (sort) {
    case "recent":
      return byRecency;
    case "name":
      return byRecency.sort((a, b) => nameCollator.compare(a.name, b.name));
    case "unsettled": {
      const getSettlementRank = (group: T) => (group.settlementState === null ? 0 : 1);
      return byRecency.sort((a, b) => getSettlementRank(a) - getSettlementRank(b));
    }
    case "amount": {
      // `byRecency` is already ordered newest-first, so currency-frequency ties break by recency.
      const primaryCurrency = findMostFrequentCurrency(byRecency);
      return byRecency.sort(
        (a, b) => getAmountSortKey(b.myBalances, primaryCurrency) - getAmountSortKey(a.myBalances, primaryCurrency)
      );
    }
  }
}
