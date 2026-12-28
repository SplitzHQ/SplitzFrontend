<script setup lang="ts">
import { useFluent } from "fluent-vue";
import { RouterLink } from "vue-router";

import AmountChip from "@/components/AmountChip/AmountChip.vue";
import Avatar from "@/components/Avatar/Avatar.vue";
import { LIST_ROW_CLASS, LIST_ROW_TEXT } from "@/components/ListRow/list-row";
import ListRowContent from "@/components/ListRow/ListRowContent.vue";
import { getGroupAvatarImages } from "@/libs/group-avatar";
import type { HomeGroupSummary } from "@/pages/HomePage/balances";

import HomeAmount from "./HomeAmount.vue";

/** Single group row in `HomeGroupList`, linking to `groupDetail` and showing per-currency balances or settlement state. */
export interface HomeGroupRowProps {
  group: HomeGroupSummary;
}

defineProps<HomeGroupRowProps>();

const { $t } = useFluent();
</script>

<template>
  <RouterLink
    :to="{ name: 'groupDetail', params: { groupId: group.groupId } }"
    :class="[LIST_ROW_CLASS, 'focus-visible:outline-offset-2']"
  >
    <ListRowContent>
      <template #title>{{ group.name }}</template>
      <template #leading>
        <Avatar size="sm" :images="getGroupAvatarImages(group)" aria-hidden="true" />
      </template>
      <template #subtitle>
        <span v-if="group.owedToMeBalances.length > 0" class="flex flex-wrap items-center gap-1">
          <span :class="['whitespace-nowrap', LIST_ROW_TEXT.direction]">{{ $t("home-you-lent") }}</span>
          <AmountChip v-for="balance in group.owedToMeBalances" :key="balance.currency" tone="owed">
            <HomeAmount :amount="balance.amount" :currency="balance.currency" />
          </AmountChip>
        </span>
        <span v-if="group.owedByMeBalances.length > 0" class="flex flex-wrap items-center gap-1">
          <span :class="['whitespace-nowrap', LIST_ROW_TEXT.direction]">{{ $t("home-you-owe") }}</span>
          <AmountChip v-for="balance in group.owedByMeBalances" :key="balance.currency" tone="owes">
            <HomeAmount :amount="balance.amount" :currency="balance.currency" />
          </AmountChip>
        </span>
        <span v-if="group.settlementState === 'none'" :class="[LIST_ROW_TEXT.subtitle, 'font-medium']">
          {{ $t("home-no-expenses") }}
        </span>
        <span v-else-if="group.settlementState === 'all'" :class="[LIST_ROW_TEXT.subtitle, 'font-medium']">
          {{ $t("home-all-settled-up") }}
        </span>
        <span v-else-if="group.settlementState === 'you'" :class="[LIST_ROW_TEXT.subtitle, 'font-medium']">
          {{ $t("home-you-are-settled-up") }}
        </span>
      </template>
    </ListRowContent>
  </RouterLink>
</template>
