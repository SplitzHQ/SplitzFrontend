import { describe, expect, it } from "vitest";

import { countGroupsByFilter, matchesHomeFilter } from "@/pages/HomePage/filters";

const usd = (amount: number) => ({ amount, currency: "USD" });
const eur = (amount: number) => ({ amount, currency: "EUR" });

describe("matchesHomeFilter", () => {
  it("matches every group when filter is 'all'", () => {
    expect(matchesHomeFilter([], "all")).toBe(true);
    expect(matchesHomeFilter([usd(0)], "all")).toBe(true);
    expect(matchesHomeFilter([usd(-10)], "all")).toBe(true);
  });

  it("matches groups with any non-zero balance for 'unsettled'", () => {
    expect(matchesHomeFilter([usd(0)], "unsettled")).toBe(false);
    expect(matchesHomeFilter([usd(15)], "unsettled")).toBe(true);
    expect(matchesHomeFilter([usd(-15)], "unsettled")).toBe(true);
  });

  it("matches a multi-currency group against both 'owed' and 'owe'", () => {
    const mixedBalances = [usd(25), eur(-10)];

    expect(matchesHomeFilter(mixedBalances, "owed")).toBe(true);
    expect(matchesHomeFilter(mixedBalances, "owe")).toBe(true);
    expect(matchesHomeFilter(mixedBalances, "unsettled")).toBe(true);
  });

  it("excludes zero-valued balances from 'owed' and 'owe'", () => {
    expect(matchesHomeFilter([usd(0)], "owed")).toBe(false);
    expect(matchesHomeFilter([usd(0)], "owe")).toBe(false);
  });
});

describe("countGroupsByFilter", () => {
  it("counts matching groups for every filter option in one pass", () => {
    const groups = [
      { myBalances: [usd(20)] },
      { myBalances: [usd(-5)] },
      { myBalances: [usd(10), eur(-3)] },
      { myBalances: [usd(0)] },
    ];

    expect(countGroupsByFilter(groups)).toEqual({
      all: 4,
      owe: 2,
      owed: 2,
      unsettled: 3,
    });
  });
});
