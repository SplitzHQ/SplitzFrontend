<script setup lang="ts">
import { useFluent } from "fluent-vue";
import { RouterLink } from "vue-router";

import Avatar from "@/components/Avatar/Avatar.vue";
import { getGroupAvatarImages } from "@/libs/group-avatar";
import type { HomeGroupSummary } from "@/pages/HomePage/balances";

import HomeAmount from "./HomeAmount.vue";

/** Single group row in `HomeGroupList`, linking to `groupDetail` and showing per-currency balances or settlement state. */
export interface HomeGroupRowProps {
  group: HomeGroupSummary;
  /** Shared row layout classes passed from `HomeGroupList`. */
  rowClass: string;
}

defineProps<HomeGroupRowProps>();

const { $t } = useFluent();
</script>

<template>
  <RouterLink :to="{ name: 'groupDetail', params: { groupId: group.groupId } }" :class="rowClass">
    <Avatar size="sm" :images="getGroupAvatarImages(group)" aria-hidden="true" />

    <div class="min-w-0 flex-1">
      <p class="truncate text-base font-semibold text-base-text-primary">
        {{ group.name }}
      </p>

      <!--
        Place owed-to-you and owed-by-you balances on separate lines with subtle status pills so green and red amounts
        stay visually distinct from the group name without breaking mid-token.
      -->
      <div class="mt-0.5 flex flex-col gap-0.5 text-sm font-medium">
        <p v-if="group.owedToMeBalances.length > 0" class="flex flex-wrap items-center gap-1">
          <span class="whitespace-nowrap text-base-text-quaternary">{{ $t("home-you-lent") }}</span>
          <span
            v-for="balance in group.owedToMeBalances"
            :key="balance.currency"
            class="rounded-md bg-base-bg-success-subtle px-1 whitespace-nowrap text-base-text-success"
          >
            <HomeAmount :amount="balance.amount" :currency="balance.currency" />
          </span>
        </p>
        <p v-if="group.owedByMeBalances.length > 0" class="flex flex-wrap items-center gap-1">
          <span class="whitespace-nowrap text-base-text-quaternary">{{ $t("home-you-owe") }}</span>
          <span
            v-for="balance in group.owedByMeBalances"
            :key="balance.currency"
            class="rounded-md bg-base-bg-error px-1 whitespace-nowrap text-base-text-error"
          >
            <HomeAmount :amount="balance.amount" :currency="balance.currency" />
          </span>
        </p>
        <span v-if="group.settlementState === 'none'" class="text-base-text-quaternary">
          {{ $t("home-no-expenses") }}
        </span>
        <span v-else-if="group.settlementState === 'all'" class="text-base-text-quaternary">
          {{ $t("home-all-settled-up") }}
        </span>
        <span v-else-if="group.settlementState === 'you'" class="text-base-text-quaternary">
          {{ $t("home-you-are-settled-up") }}
        </span>
      </div>
    </div>
  </RouterLink>
</template>
