import { describe, expect, it } from "vitest";

import { clampAmount, MAX_INTEGER_DIGITS } from "../amount-limit";

describe("clampAmount", () => {
  it("rounds values half up to the requested decimal places", () => {
    expect(clampAmount("3.33333333333333333333", { maxDecimals: 2 })).toBe(3.33);
    expect(clampAmount("0.66666666666666666667", { maxDecimals: 2 })).toBe(0.67);
    expect(clampAmount("12.5", { maxDecimals: 0 })).toBe(13);
    expect(clampAmount("1.2345", { maxDecimals: 3 })).toBe(1.235);
  });

  it("clamps values above the default 12-digit integer cap", () => {
    expect(MAX_INTEGER_DIGITS).toBe(12);
    expect(clampAmount("999999999999.99", { maxDecimals: 2 })).toBe(999_999_999_999.99);
    expect(clampAmount("1000000000000", { maxDecimals: 2 })).toBe(999_999_999_999.99);
    expect(clampAmount("9".repeat(40), { maxDecimals: 0 })).toBe(999_999_999_999);
    expect(clampAmount("9".repeat(40), { maxDecimals: 3 })).toBe(999_999_999_999.999);
  });

  it("clamps negative inputs to 0 unless `allowNegative` is true", () => {
    expect(clampAmount("-5.25", { maxDecimals: 2 })).toBe(0);
    expect(clampAmount("-5.256", { allowNegative: true, maxDecimals: 2 })).toBe(-5.26);
    expect(clampAmount("-1000000000000", { allowNegative: true, maxDecimals: 2 })).toBe(-999_999_999_999.99);
  });

  it("returns 0 for empty, zero, or invalid strings without negative zero", () => {
    expect(clampAmount("", { maxDecimals: 2 })).toBe(0);
    expect(clampAmount("abc", { maxDecimals: 2 })).toBe(0);
    expect(Object.is(clampAmount("-0.001", { allowNegative: true, maxDecimals: 2 }), 0)).toBe(true);
  });
});
