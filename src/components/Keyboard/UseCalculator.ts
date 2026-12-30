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

/**
 * Manages the expression line and evaluated total for the on-screen number keyboard.
 *
 * Uses `big.js` and exposes `result` as a plain decimal string so arithmetic stays exact (for example `0.1 + 0.2`
 * gives `"0.3"`) and large values never lose precision or switch to scientific notation. Operations evaluate left to
 * right, and `expression` inserts parentheses when needed to show that order.
 */
export default function useCalculator() {
  const stack = ref<CalculatorStack[]>([]);

  /** Appends a digit to the current number, or starts a new number if the line is empty or ends with an operator. */
  function input(digit: CalculatorInput) {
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

  /** Pushes an operator, replacing the previous operator if two are pressed in a row. */
  function pushOperator(operator: Operator) {
    const last = stack.value[stack.value.length - 1];
    if (last && isOperator(last)) {
      stack.value.pop();
    }
    stack.value.push(operator);
  }

  /** Handles the `+` key. Ignored on an empty line. */
  function plus() {
    if (stack.value.length === 0) return;
    pushOperator("+");
  }

  /** Handles the `-` key. Starts `0 -` on an empty line so the user can enter a negative adjustment. */
  function minus() {
    if (stack.value.length === 0) {
      stack.value.push([Big(0), false, 0], "-");
      return;
    }
    pushOperator("-");
  }

  /** Handles the `×` key. Ignored on an empty line. */
  function times() {
    if (stack.value.length === 0) return;
    pushOperator("×");
  }

  /** Handles the `÷` key. Ignored on an empty line. */
  function div() {
    if (stack.value.length === 0) return;
    pushOperator("÷");
  }

  /** Adds a decimal point to the current number, or starts `0.` after an empty line or operator. */
  function dot() {
    const last = stack.value[stack.value.length - 1];
    if (!last || isOperator(last)) {
      stack.value.push([Big(0), true, 0]);
      return;
    }

    if (!last[1]) {
      last[1] = true;
    }
  }

  /** Removes the last digit, decimal point, or operator from the line. */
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

  /** Replaces the line with a single decimal string. Empty, zero, null, or invalid values clear the line. */
  function initialize(value: string | null) {
    const trimmed = value?.trim();
    if (!trimmed) {
      stack.value = [];
      return;
    }

    let bigValue: Big;
    try {
      bigValue = new Big(trimmed);
    } catch {
      stack.value = [];
      return;
    }

    if (bigValue.eq(0)) {
      stack.value = [];
      return;
    }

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

  /** Evaluated total as an exact plain decimal string. Returns `"0"` when the line is empty. */
  const result = computed(() => evaluate(stack.value).toFixed());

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

/** Type guard for operator tokens in the calculator stack. */
function isOperator(item: CalculatorStack): item is Operator {
  return item === "+" || item === "-" || item === "×" || item === "÷";
}

/** Converts a partial number tuple into its exact `Big` value. */
function evaluatePartialNumber([digits, , decimals]: PartialNumber): Big {
  return digits.div(Big(10).pow(decimals));
}
