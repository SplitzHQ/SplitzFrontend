/** Fallback decimal places when `Intl` does not recognize a currency code. */
const DEFAULT_FRACTION_DIGITS = 2;

/** Validated `Intl.NumberFormat` currency options. */
export interface CurrencyFormatOptions {
  currency: string;
  style: "currency";
}

/** Returns `Intl.NumberFormat` options for `currency`, or `null` when `currency` is not a valid ISO 4217 code. */
export function currencyFormatOptions(currency: string): CurrencyFormatOptions | null {
  const options: CurrencyFormatOptions = { currency, style: "currency" };
  try {
    // `Intl.NumberFormat` throws `RangeError` when `currency` is malformed or unrecognized.
    new Intl.NumberFormat(undefined, options).resolvedOptions();
    return options;
  } catch {
    return null;
  }
}

/**
 * Returns the standard number of decimal places for an ISO 4217 currency code (for example 0 for JPY, 2 for USD,
 * and 3 for KWD). Falls back to 2 when `Intl` rejects the code.
 */
export function currencyFractionDigits(currency: string): number {
  const options = currencyFormatOptions(currency);
  if (!options) return DEFAULT_FRACTION_DIGITS;
  // Use the fixed "en" locale so the digit count stays consistent across devices.
  return new Intl.NumberFormat("en", options).resolvedOptions().maximumFractionDigits ?? DEFAULT_FRACTION_DIGITS;
}

/**
 * Formats `amount` in `currency` using the runtime locale, falling back to `<amount> <currency>` when `Intl` rejects
 * `currency`. Formats the absolute value by default (`absolute = true`) for UI labels that already state direction.
 */
export function formatCurrency(amount: number | string, currency: string, absolute = true): string {
  const numericAmount = typeof amount === "string" ? Number(amount) : amount;
  const normalizedAmount = absolute ? Math.abs(numericAmount) : numericAmount;
  const options = currencyFormatOptions(currency);
  return options
    ? new Intl.NumberFormat(undefined, options).format(normalizedAmount)
    : `${normalizedAmount.toFixed(DEFAULT_FRACTION_DIGITS)} ${currency}`;
}
