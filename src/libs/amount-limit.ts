import { Big } from "big.js";

/**
 * Default maximum digits before the decimal point (up to 999,999,999,999).
 * Covers high-denomination currencies such as VND, IDR, and KRW while keeping up to 3 decimal places exact in a JS number.
 */
export const MAX_INTEGER_DIGITS = 12;

/** Constraints applied when converting a raw calculator string into a stored numeric value. */
export interface AmountLimitOptions {
  /** Allows negative values when true (used for split adjustments). Defaults to `false`. */
  allowNegative?: boolean;
  /** Maximum digits allowed after the decimal point. Values round half up to this count. */
  maxDecimals: number;
  /** Maximum digits allowed before the decimal point. Defaults to `MAX_INTEGER_DIGITS` (12). */
  maxIntegerDigits?: number;
}

/**
 * Parses a decimal string from the keyboard, rounds it half up to `maxDecimals`, and clamps its magnitude
 * to `maxIntegerDigits`. Returns `0` for empty or invalid strings.
 */
export function clampAmount(raw: string, options: AmountLimitOptions): number {
  const { allowNegative = false, maxDecimals, maxIntegerDigits = MAX_INTEGER_DIGITS } = options;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  let parsed: Big;
  try {
    parsed = new Big(trimmed);
  } catch {
    return 0;
  }

  if (!allowNegative && parsed.lt(0)) return 0;

  const rounded = parsed.round(maxDecimals, Big.roundHalfUp);
  // Largest representable value with `maxIntegerDigits` before the dot and `maxDecimals` after it.
  const maxMagnitude = Big(10).pow(maxIntegerDigits).minus(Big(10).pow(-maxDecimals));

  if (rounded.gt(maxMagnitude)) return maxMagnitude.toNumber();
  if (rounded.lt(maxMagnitude.neg())) return maxMagnitude.neg().toNumber();

  const numeric = rounded.toNumber();
  return numeric === 0 ? 0 : numeric;
}
