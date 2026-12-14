<script setup lang="ts">
import { PhCaretRight } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, ref } from "vue";

import Sheet from "@/components/Sheet/Sheet.vue";
import { getPrimaryCurrencyTotalBalance, type HomeBalance } from "@/pages/HomePage/balances";

import HomeAmount from "./HomeAmount.vue";

/** Displays the user's primary net balance and opens a per-currency breakdown sheet when multiple currencies are open. */
export interface HomeTotalBalanceProps {
  /** Currency preferred for the headline total, usually the most frequent open currency across groups. */
  primaryCurrency?: string;
  /** Per-currency net balances for the current user. Zero-valued entries are omitted. */
  totals: readonly HomeBalance[];
}

const props = defineProps<HomeTotalBalanceProps>();

const { $t } = useFluent();

const isBreakdownOpen = ref(false);

const nonZeroTotals = computed(() => props.totals.filter(({ amount }) => amount !== 0));
const primaryTotal = computed(() => getPrimaryCurrencyTotalBalance(nonZeroTotals.value, props.primaryCurrency));
const canOpenBreakdown = computed(() => nonZeroTotals.value.length > 1);

function openBreakdown(): void {
  if (canOpenBreakdown.value) isBreakdownOpen.value = true;
}

/** Breakdown sheet sections grouped by direction, with amounts owed to the user first. */
const balanceSections = computed(() =>
  [
    {
      amountClass: "text-base-text-success",
      key: "lent",
      labelId: "home-you-lent",
      totals: nonZeroTotals.value.filter(({ amount }) => amount > 0),
    },
    {
      amountClass: "text-base-text-error",
      key: "owe",
      labelId: "home-you-owe",
      totals: nonZeroTotals.value.filter(({ amount }) => amount < 0),
    },
  ].filter((section) => section.totals.length > 0)
);
</script>

<template>
  <component
    :is="canOpenBreakdown ? 'button' : 'div'"
    :type="canOpenBreakdown ? 'button' : undefined"
    class="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-base-bg-secondary px-4 text-left text-base whitespace-nowrap"
    :class="
      canOpenBreakdown &&
      'touch-manipulation transition-colors duration-hover-in ease-standard hover:bg-base-bg-secondary_hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-border-brand-solid active:bg-base-bg-secondary_hover'
    "
    data-testid="home-total-balance"
    @click="openBreakdown"
  >
    <span class="text-sm font-medium text-base-text-quaternary">{{ $t("home-total-balance") }}</span>
    <span class="flex items-center gap-1.5">
      <!-- Keep a single mounted `HomeAmount` across sign changes so digits roll instead of remounting. -->
      <span
        v-if="primaryTotal"
        class="font-semibold tabular-nums"
        :class="primaryTotal.amount < 0 ? 'text-base-text-error' : 'text-base-text-success'"
      >
        {{ primaryTotal.amount < 0 ? "−" : "+" }}
        <HomeAmount :amount="primaryTotal.amount" :currency="primaryTotal.currency" />
      </span>
      <span v-else class="text-sm font-medium text-base-text-quaternary">{{ $t("home-you-are-settled-up") }}</span>
      <PhCaretRight v-if="canOpenBreakdown" class="icon-4 text-base-text-quinary" aria-hidden="true" />
    </span>
  </component>

  <Sheet v-model="isBreakdownOpen" :title="$t('home-total-balance')" detent="medium" show-close-button>
    <div class="flex flex-col gap-5 text-base">
      <section v-for="section in balanceSections" :key="section.key" class="flex flex-col gap-1">
        <h3 class="text-sm font-semibold text-base-text-quaternary">
          {{ $t(section.labelId) }}
        </h3>
        <p
          v-for="total in section.totals"
          :key="total.currency"
          class="flex min-h-10 items-center justify-between gap-3 whitespace-nowrap"
        >
          <span class="text-base-text-secondary">{{ total.currency }}</span>
          <span class="font-medium tabular-nums" :class="section.amountClass">
            <HomeAmount :amount="total.amount" :currency="total.currency" />
          </span>
        </p>
      </section>
    </div>
  </Sheet>
</template>
