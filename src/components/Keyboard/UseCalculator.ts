import { Big } from "big.js";
import { computed, ref } from "vue";

/** A single digit key on the calculator keypad. */
export type CalculatorInput = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/**
 * A number currently on the expression line: its unscaled digits, whether a decimal point was typed, and the count
 * of decimal digits. For example, "1.50" is `[Big(150), true, 2]`. Storing the raw entry preserves trailing zeros
 * and a dangling decimal point while the user types.
 */
export type PartialNumber = [Big, boolean, number];

/** An arithmetic operator key. */
export type Operator = "+" | "-" | "×" | "÷";

type CalculatorStack = PartialNumber | Operator;

/** Digit limits enforced on the calculator line. See `keyboard.usage.ts` for app defaults. */
export interface CalculatorLimits {
  /** Maximum digits allowed after the decimal point. The evaluated result rounds to this count, and 0 blocks the dot key. */
  maxDecimals: number;
  /** Maximum digits allowed before the decimal point in each operand and in the rounded result. */
  maxIntegerDigits: number;
}

/** Options passed to `useCalculator`. */
export interface CalculatorOptions {
  /** Getter returning the active limits so changes to currency or split method take effect while the keyboard is open. */
  limits?: () => CalculatorLimits;
}

/**
 * Manages the expression line and evaluated total for the on-screen number keyboard.
 *
 * Uses `big.js` to avoid floating-point drift (for example `0.1 + 0.2 === 0.3`). Operations evaluate left to right,
 * and `expression` inserts parentheses when needed to show that order. Every key action except `backspace` returns
 * `false` and leaves the line unchanged if the key would exceed the active limits.
 */
export default function useCalculator({ limits }: CalculatorOptions = {}) {
  const stack = ref<CalculatorStack[]>([]);

  /**
   * Applies a stack mutation and rolls it back if the resulting line exceeds the active limits.
   * Checking after the change handles cases where an operator or digit pushes a previously valid expression over the
   * result limit (for example `5000 × 5000`).
   */
  function runWithinLimits(mutate: () => void): boolean {
    const activeLimits = limits?.();
    if (!activeLimits) {
      mutate();
      return true;
    }

    const previousStack = cloneStack(stack.value);
    mutate();
    if (isWithinLimits(stack.value, activeLimits)) return true;

    stack.value = previousStack;
    return false;
  }

  /** Appends a digit to the current number, or starts a new number if the line is empty or ends with an operator. */
  function appendDigit(digit: CalculatorInput) {
    const last = stack.value[stack.value.length - 1];
    if (!last || isOperator(last)) {
      stack.value.push([new Big(digit), false, 0]);
      return;
    }

    const shifted = last[0].times(10);
    // Negative numbers grow away from zero by subtracting the new digit.
    last[0] = last[0].lt(0) ? shifted.minus(digit) : shifted.plus(digit);
    if (last[1]) {
      last[2]++;
    }
  }

  /** Adds a decimal point to the current number, or starts `0.` after an empty line or operator. */
  function appendDot() {
    const last = stack.value[stack.value.length - 1];
    if (!last || isOperator(last)) {
      stack.value.push([Big(0), true, 0]);
      return;
    }

    if (!last[1]) {
      last[1] = true;
    }
  }

  /** Pushes an operator, replacing the previous operator if two are pressed in a row. */
  function pushOperator(operator: Operator) {
    const last = stack.value[stack.value.length - 1];
    if (last && isOperator(last)) {
      stack.value.pop();
    }
    stack.value.push(operator);
  }

  /** Handles a digit key press and reports whether it stayed within limits. */
  function input(digit: CalculatorInput): boolean {
    return runWithinLimits(() => appendDigit(digit));
  }

  /** Handles the `+` key. Ignored on an empty line. */
  function plus(): boolean {
    if (stack.value.length === 0) return true;
    return runWithinLimits(() => pushOperator("+"));
  }

  /** Handles the `-` key. Starts `0 -` on an empty line so the user can enter a negative adjustment. */
  function minus(): boolean {
    if (stack.value.length === 0) {
      stack.value.push([Big(0), false, 0], "-");
      return true;
    }
    return runWithinLimits(() => pushOperator("-"));
  }

  /** Handles the `×` key. Ignored on an empty line. */
  function times(): boolean {
    if (stack.value.length === 0) return true;
    return runWithinLimits(() => pushOperator("×"));
  }

  /** Handles the `÷` key. Ignored on an empty line. */
  function div(): boolean {
    if (stack.value.length === 0) return true;
    return runWithinLimits(() => pushOperator("÷"));
  }

  /** Handles the decimal point key and reports whether it stayed within limits. */
  function dot(): boolean {
    return runWithinLimits(appendDot);
  }

  /** Removes the last digit, decimal point, or operator from the line. Always allowed regardless of limits. */
  function backspace() {
    const last = stack.value[stack.value.length - 1];
    if (!last) return;

    if (isOperator(last)) {
      stack.value.pop();
      return;
    }

    // Remove a trailing decimal point before removing integer digits.
    if (last[1] && last[2] === 0) {
      last[1] = false;
      return;
    }

    if (last[1]) {
      last[2]--;
    }

    last[0] = last[0].div(10).round(0, Big.roundDown);
    if (last[0].eq(0) && !last[1]) {
      stack.value.pop();
    }
  }

  /** Replaces the line with a single number. Zero, null, and non-finite numbers clear the line. */
  function initialize(value: number | null) {
    if (value === null || value === 0 || !Number.isFinite(value)) {
      stack.value = [];
      return;
    }

    const bigValue = new Big(value);
    // `toFixed()` avoids scientific notation like "1e-7", so searching for "." works for all magnitudes.
    const formatted = bigValue.toFixed();
    const decimalIndex = formatted.indexOf(".");

    if (decimalIndex === -1) {
      stack.value = [[bigValue, false, 0]];
      return;
    }

    const decimalPlaces = formatted.length - decimalIndex - 1;
    const scaledDigits = bigValue.times(Big(10).pow(decimalPlaces));
    stack.value = [[scaledDigits, true, decimalPlaces]];
  }

  /** Evaluated total, rounded half up to `maxDecimals` when limits are active. */
  const result = computed(() => roundToLimits(evaluate(stack.value), limits?.()).toNumber());

  /** Formatted tokens for the expression display, with parentheses added where left-to-right order differs from precedence. */
  const expression = computed(() => {
    const tokens: string[] = [];
    let lastOperator: Operator | null = null;

    for (const item of stack.value) {
      if (isOperator(item)) {
        if (needsGrouping(lastOperator, item)) {
          tokens.unshift("(");
          tokens.push(")");
        }
        tokens.push(item);
        lastOperator = item;
      } else {
        tokens.push(formatPartialNumber(item));
      }
    }

    return tokens;
  });

  return {
    backspace,
    div,
    dot,
    expression,
    initialize,
    input,
    minus,
    plus,
    result,
    times,
  };
}

/** Shallowly clones the stack entries. `Big` instances are immutable, so copying tuples is enough. */
function cloneStack(items: CalculatorStack[]): CalculatorStack[] {
  return items.map((item) => (isOperator(item) ? item : ([...item] as PartialNumber)));
}

/** Evaluates the stack strictly from left to right. Returns 0 for an empty stack. */
function evaluate(stack: CalculatorStack[]): Big {
  let total: Big | null = null;
  let pendingOperator: Operator | null = null;

  for (const item of stack) {
    if (isOperator(item)) {
      pendingOperator = item;
      continue;
    }

    const operand = evaluatePartialNumber(item);
    if (total === null) {
      total = operand;
    } else if (pendingOperator !== null) {
      total = applyOperator(total, pendingOperator, operand);
    }
  }

  return total ?? Big(0);
}

/** Applies one binary operator to the running total. Division by zero keeps the previous total. */
function applyOperator(left: Big, operator: Operator, right: Big): Big {
  switch (operator) {
    case "+":
      return left.plus(right);
    case "-":
      return left.minus(right);
    case "×":
      return left.times(right);
    case "÷":
      // A zero divisor is often an unfinished entry like the start of "0.5", and big.js throws on division by zero.
      return right.eq(0) ? left : left.div(right);
  }
}

/** Formats a partial number while keeping typed trailing zeros and a trailing decimal point. */
function formatPartialNumber(entry: PartialNumber): string {
  const [, hasDot, decimals] = entry;
  const formatted = evaluatePartialNumber(entry).toFixed(decimals, Big.roundHalfUp);
  return hasDot && decimals === 0 ? `${formatted}.` : formatted;
}

/** Returns true when a higher-precedence operator follows `+` or `-`, requiring parentheses for left-to-right display. */
function needsGrouping(previous: Operator | null, current: Operator): boolean {
  return (previous === "+" || previous === "-") && (current === "×" || current === "÷");
}

/** Rounds a value half up to the configured decimal places, or returns it unchanged when no limits are set. */
function roundToLimits(value: Big, limits: CalculatorLimits | undefined): Big {
  return limits ? value.round(limits.maxDecimals, Big.roundHalfUp) : value;
}

/** Counts the digits before the decimal point. `0.5` has 1 integer digit. */
function countIntegerDigits(value: Big): number {
  return value.abs().round(0, Big.roundDown).toFixed().length;
}

/**
 * Checks that every operand and the rounded result stay within the configured digit limits.
 * Checking the rounded total catches overflow from rounding (such as `9,999,999.996` rounding to `10,000,000`)
 * as well as large products like `5000 × 5000`.
 */
function isWithinLimits(stack: CalculatorStack[], limits: CalculatorLimits): boolean {
  const operandsFit = stack.every((item) => {
    if (isOperator(item)) return true;
    const [, hasDot, decimals] = item;
    if (hasDot && limits.maxDecimals === 0) return false;
    return decimals <= limits.maxDecimals && countIntegerDigits(evaluatePartialNumber(item)) <= limits.maxIntegerDigits;
  });

  return operandsFit && countIntegerDigits(roundToLimits(evaluate(stack), limits)) <= limits.maxIntegerDigits;
}

/** Type guard for operator tokens in the calculator stack. */
function isOperator(item: CalculatorStack): item is Operator {
  return item === "+" || item === "-" || item === "×" || item === "÷";
}

/** Converts a partial number tuple into its exact `Big` value. */
function evaluatePartialNumber([digits, , decimals]: PartialNumber): Big {
  return digits.div(Big(10).pow(decimals));
}
