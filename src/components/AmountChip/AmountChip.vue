<script setup lang="ts">
import { formatCurrency } from "@/libs/format-currency";

/**
 * Tinted amount pill for directional money values: green when someone owes the user, red when the user owes money.
 * Displays an unsigned absolute value because the adjacent direction label states who owes whom.
 * See `amount-chip.usage.ts`.
 */
export interface AmountChipProps {
  /** `owed` for money owed to the user; `owes` for money the user owes. */
  tone: "owed" | "owes";
  /** Monetary value formatted as an absolute amount. Omit when providing custom slot content. */
  amount?: number | string;
  /** ISO 4217 currency code. */
  currency?: string;
}

const { tone, amount = 0, currency = "" } = defineProps<AmountChipProps>();

defineSlots<{
  /** Custom amount content, such as an animated rolling number. */
  default?: () => unknown;
}>();

// Keep full Tailwind class strings static so the scanner extracts them.
const TONE_CLASS: Record<AmountChipProps["tone"], string> = {
  owed: "bg-base-bg-success-subtle text-base-text-success",
  owes: "bg-base-bg-danger-subtle text-base-text-owe",
};
</script>

<template>
  <span :class="['rounded-md px-1 text-sm font-medium whitespace-nowrap', TONE_CLASS[tone]]">
    <slot>{{ formatCurrency(amount, currency) }}</slot>
  </span>
</template>
