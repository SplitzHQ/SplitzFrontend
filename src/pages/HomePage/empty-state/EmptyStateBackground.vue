<script setup lang="ts">
import { PhAirplaneTilt, PhCar, PhForkKnife, PhHandCoins, PhReceipt, PhUsersThree } from "@phosphor-icons/vue";
import type { Component } from "vue";

import BackgroundCircle from "./BackgroundCircle.svg";

/** Decorative concentric-ring artwork with floating expense-category icon badges for `HomeEmptyState`. */
interface CategoryBadge {
  icon: Component;
  iconClass: string;
  left: string;
  paddingClass: string;
  top: string;
}

const CATEGORY_BADGES: readonly CategoryBadge[] = [
  { icon: PhHandCoins, iconClass: "size-6", left: "19.7%", paddingClass: "p-2", top: "26.6%" },
  { icon: PhForkKnife, iconClass: "size-4", left: "70.6%", paddingClass: "p-1.5", top: "33.3%" },
  { icon: PhAirplaneTilt, iconClass: "size-4", left: "7.1%", paddingClass: "p-1.5", top: "44.4%" },
  { icon: PhCar, iconClass: "size-4", left: "85.7%", paddingClass: "p-1.5", top: "51.4%" },
  { icon: PhUsersThree, iconClass: "size-6", left: "22.1%", paddingClass: "p-2", top: "60.6%" },
  { icon: PhReceipt, iconClass: "size-6", left: "67.4%", paddingClass: "p-2", top: "64.4%" },
];

const backgroundImageUrl = `url("${BackgroundCircle}")`;
</script>

<template>
  <div
    aria-hidden="true"
    class="relative size-90 shrink-0 bg-cover bg-center bg-no-repeat"
    :style="{ backgroundImage: backgroundImageUrl }"
  >
    <div
      v-for="(badge, index) in CATEGORY_BADGES"
      :key="index"
      class="absolute z-10 flex items-start rounded-lg bg-core-alpha-brand-10 backdrop-blur-[2px]"
      :class="badge.paddingClass"
      :style="{ left: badge.left, top: badge.top }"
    >
      <component :is="badge.icon" weight="duotone" class="text-util-color-brand-500" :class="badge.iconClass" />
    </div>
  </div>
</template>
