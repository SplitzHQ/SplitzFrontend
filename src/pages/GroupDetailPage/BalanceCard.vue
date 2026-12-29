<script setup lang="ts">
import { useFluent } from "fluent-vue";
import { computed } from "vue";

import type { GroupMemberTransferDto } from "@/backend";
import AmountChip from "@/components/AmountChip/AmountChip.vue";
import Avatar from "@/components/Avatar/Avatar.vue";
import SButton from "@/components/SButton/SButton.vue";
import { formatCurrency } from "@/libs/format-currency";

/** Member balance line paired with the member's optional avatar photo. */
export interface GroupMemberTransferDtoWithPhoto extends GroupMemberTransferDto {
  /** Member photo path, omitted when the member has no uploaded photo. */
  photo?: string | null;
}

/** Net balance and per-member breakdown for a single currency. */
export interface BalanceCardProps {
  totalBalance: string;
  currency: string;
  memberBalances: GroupMemberTransferDtoWithPhoto[];
}

const { totalBalance, currency, memberBalances } = defineProps<BalanceCardProps>();
const emit = defineEmits<{ settleUp: [] }>();

const { $t } = useFluent();

const total = computed(() => Number(totalBalance));
const hasMemberBalances = computed(() => memberBalances.length > 0);
const isSettled = computed(() => total.value === 0 && !hasMemberBalances.value);

/** Direction heading above the total so the numeric value renders without a leading sign. */
const totalLabel = computed(() => {
  if (isSettled.value) return $t("group-detail-all-settled");
  if (total.value === 0) return $t("group-detail-total-balance");
  return total.value < 0 ? $t("group-detail-you-owe-label") : $t("group-detail-you-lent-label");
});

const totalColor = computed(() => {
  if (total.value === 0) return "text-base-text-primary";
  return total.value < 0 ? "text-base-text-error" : "text-base-text-success";
});

/** Negative transfer amounts represent money the member owes the current user. */
const owesYou = (member: GroupMemberTransferDtoWithPhoto) => Number(member.amount) < 0;
</script>

<template>
  <div class="flex flex-col gap-4 rounded-2xl bg-core-alpha-brand-5 p-4" data-test="balance-card">
    <div class="flex items-center gap-3">
      <div class="flex min-w-0 flex-1 flex-col">
        <p class="text-sm text-base-text-quaternary">{{ totalLabel }}</p>
        <p class="text-display-lg font-medium wrap-break-word" :class="totalColor" data-test="balance-card-total">
          {{ formatCurrency(totalBalance, currency) }}
        </p>
      </div>
      <!-- Hide Settle up when the user is settled up. -->
      <SButton v-if="!isSettled" class="shrink-0" variant="primary" size="md" @click="emit('settleUp')">
        {{ $t("group-detail-settle-up") }}
      </SButton>
    </div>

    <!--
      Each member line places the avatar, localized direction text, and trailing `AmountChip` on one row.
      `<i18n>` runs as a flex row with `whitespace-pre` so only the member name shrinks and truncates,
      keeping surrounding localized words intact regardless of whether the locale puts the name first or last.
    -->
    <ul v-if="hasMemberBalances" class="flex flex-col gap-2">
      <li v-for="member in memberBalances" :key="member.userId" class="flex items-center gap-2">
        <Avatar aria-hidden="true" class="shrink-0" :images="[{ alt: member.name, src: member.photo }]" size="xxs" />
        <i18n
          :path="owesYou(member) ? 'group-detail-owes-you' : 'group-detail-you-owe'"
          class="flex min-w-0 flex-1 text-sm font-medium whitespace-pre text-base-text-quaternary"
          data-test="balance-card-direction"
        >
          <template #name>
            <span class="min-w-0 truncate text-base-text-primary">{{ member.name }}</span>
          </template>
        </i18n>
        <AmountChip
          class="shrink-0"
          :tone="owesYou(member) ? 'owed' : 'owes'"
          :amount="member.amount"
          :currency="member.currency"
        />
      </li>
    </ul>
  </div>
</template>
