<script setup lang="ts">
import { PhBackspace, PhDivide, PhMinus, PhPlus, PhX } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, useTemplateRef, watch } from "vue";

import SButton from "@/components/SButton/SButton.vue";
import { shakeElement } from "@/libs/motion";

import useCalculator, { type CalculatorInput, type Operator } from "./UseCalculator";

/**
 * On-screen number keyboard with a calculator expression line above the keys. See `keyboard.usage.ts` for usage rules.
 * The evaluated value is exposed via `v-model`; the caller renders the formatted amount.
 */
export interface KeyboardProps {
  /**
   * Frame style around the keypad. `primary` adds a top border and fill for a docked sheet keyboard.
   * `ghost` leaves the background transparent for an inline page keyboard.
   */
  variant: "ghost" | "primary";
  /** Maximum digits allowed before the decimal point in each operand and in the result. Defaults to 7. */
  maxIntegerDigits?: number;
  /**
   * Maximum digits allowed after the decimal point. The result rounds to this count, and 0 blocks the decimal key.
   * Defaults to 2. For monetary amounts, pass `currencyFractionDigits` for the currency.
   */
  maxDecimals?: number;
}

type KeyboardKey = CalculatorInput | Operator | "." | "backspace";

/** Short haptic pulse in milliseconds when a key press exceeds a limit. */
const REJECT_VIBRATION_MS = 20;

const model = defineModel<number | null>();
const { maxIntegerDigits = 7, maxDecimals = 2 } = defineProps<KeyboardProps>();

const { $t } = useFluent();
const calculator = useCalculator({ limits: () => ({ maxDecimals, maxIntegerDigits }) });
const lineEl = useTemplateRef("line");

calculator.initialize(model.value ?? null);

// Sync external model updates into the calculator while ignoring values written by the keyboard itself.
watch(
  () => model.value,
  (newValue) => {
    if (newValue !== calculator.result.value) {
      calculator.initialize(newValue ?? null);
    }
  }
);

const expression = computed(() => calculator.expression.value.join(" "));

/** Dispatches one key press to the calculator and returns `false` when it exceeds a limit. Backspace always succeeds. */
function applyKeyPress(key: KeyboardKey): boolean {
  switch (key) {
    case "backspace":
      calculator.backspace();
      return true;
    case ".":
      return calculator.dot();
    case "+":
      return calculator.plus();
    case "-":
      return calculator.minus();
    case "×":
      return calculator.times();
    case "÷":
      return calculator.div();
    default:
      return calculator.input(key);
  }
}

/**
 * Handles a keypad tap and updates `v-model`.
 * When a key exceeds a limit, the value stays unchanged and the expression line shakes with a short vibration.
 * Reduced motion disables the shake while keeping haptic vibration on supported devices (iOS Safari omits `vibrate`).
 */
function input(key: KeyboardKey) {
  if (!applyKeyPress(key)) {
    shakeElement(lineEl.value);
    navigator.vibrate?.(REJECT_VIBRATION_MS);
    return;
  }

  model.value = calculator.result.value;
}
</script>

<template>
  <div
    :class="[
      'flex flex-col gap-2 border-t',
      variant === 'primary' ? 'border-base-border-tertiary bg-base-bg-secondary' : 'border-transparent',
    ]"
  >
    <!-- Screen readers announce the expression line after each key press; the caller displays the formatted total. -->
    <div
      ref="line"
      class="flex h-7 items-center justify-center text-lg font-normal text-base-text-brand"
      aria-live="polite"
      aria-atomic="true"
      data-test="keyboard-expression"
    >
      {{ expression }}
    </div>
    <div
      class="grid grow grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,max-content)] gap-2 select-none"
      role="group"
      :aria-label="$t('keyboard-label')"
    >
      <SButton variant="ghost" size="xl" @click="input(1)">1</SButton>
      <SButton variant="ghost" size="xl" @click="input(2)">2</SButton>
      <SButton variant="ghost" size="xl" @click="input(3)">3</SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-plus')" @click="input('+')">
        <template #icon-left>
          <PhPlus />
        </template>
      </SButton>
      <SButton variant="ghost" size="xl" @click="input(4)">4</SButton>
      <SButton variant="ghost" size="xl" @click="input(5)">5</SButton>
      <SButton variant="ghost" size="xl" @click="input(6)">6</SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-minus')" @click="input('-')">
        <template #icon-left>
          <PhMinus />
        </template>
      </SButton>
      <SButton variant="ghost" size="xl" @click="input(7)">7</SButton>
      <SButton variant="ghost" size="xl" @click="input(8)">8</SButton>
      <SButton variant="ghost" size="xl" @click="input(9)">9</SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-times')" @click="input('×')">
        <template #icon-left>
          <PhX />
        </template>
      </SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-decimal')" @click="input('.')">.</SButton>
      <SButton variant="ghost" size="xl" @click="input(0)">0</SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-backspace')" @click="input('backspace')">
        <template #icon-left>
          <PhBackspace />
        </template>
      </SButton>
      <SButton variant="ghost" size="xl" :aria-label="$t('keyboard-divide')" @click="input('÷')">
        <template #icon-left>
          <PhDivide />
        </template>
      </SButton>
    </div>
  </div>
</template>
