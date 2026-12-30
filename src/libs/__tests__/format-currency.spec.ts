import { describe, expect, it } from "vitest";

import { currencyFractionDigits } from "../format-currency";

describe("currencyFractionDigits", () => {
  it("returns the decimal places for known ISO 4217 currency codes", () => {
    expect(currencyFractionDigits("JPY")).toBe(0);
    expect(currencyFractionDigits("USD")).toBe(2);
    expect(currencyFractionDigits("CNY")).toBe(2);
    expect(currencyFractionDigits("KWD")).toBe(3);
  });

  it("falls back to two decimal places for an unrecognized currency code", () => {
    expect(currencyFractionDigits("NOT-A-CODE")).toBe(2);
  });
});
