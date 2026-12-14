<script setup lang="ts">
import { PhArrowLeft, PhX } from "@phosphor-icons/vue";
import { useEventListener } from "@vueuse/core";
import { computed, onMounted, shallowRef, useTemplateRef } from "vue";
import type { RouteLocationRaw } from "vue-router";

import SIconButton from "@/components/SButton/SIconButton.vue";
import { frostedBarStyle } from "@/libs/frosted-bar";
import { getPageScrollState } from "@/libs/page-transition";
import { useRouterHistoryStore } from "@/stores/routing-history";

/**
 * The header of a secondary page. See `header.usage.ts`.
 * The default slot is the h1 of the page, so it must hold only phrasing content, for example text or a `span`.
 * The `right` slot holds the actions of the page, after the close button.
 */
export interface HeaderMobileSecondaryProps {
  /** Shows a button that opens the earlier page. */
  enableBackButton?: boolean;
  /** Shows a button that leaves the flow and opens the page where the flow started. */
  enableCloseButton?: boolean;
  /** The page that the two buttons open when the history has no page to return to. The default is the home page. */
  fallback?: RouteLocationRaw;
}

const routerHistoryStore = useRouterHistoryStore();

const { enableBackButton, enableCloseButton, fallback } = defineProps<HeaderMobileSecondaryProps>();

const goBack = () => {
  routerHistoryStore.goBack({ fallback });
};

const close = () => {
  routerHistoryStore.restoreSnapshot({ fallback });
};

const headerElement = useTemplateRef<HTMLElement>("headerElement");
/** True while page content sits scrolled under the header, revealing the bottom divider. */
const isScrolled = shallowRef(false);

/**
 * Updates `isScrolled` from the active page scroll container.
 * Handles window scrolling, pinned `.page` layers during route transitions, and custom scroll
 * containers wrapping the header (while ignoring unrelated inner scroll areas such as sheets).
 */
function syncScrollState(event?: Event): void {
  const target = event?.target;
  if (target instanceof Element && headerElement.value !== null && target.contains(headerElement.value)) {
    isScrolled.value = target.scrollTop > 0;
    return;
  }
  isScrolled.value = getPageScrollState(headerElement.value).scrollTop > 0;
}

// Capture phase catches scroll events from pinned `.page` containers and nested preview frames (scroll does not bubble).
useEventListener(window, "scroll", syncScrollState, { capture: true, passive: true });
onMounted(() => syncScrollState());

const barStyle = computed(() => frostedBarStyle({ color: "var(--base-bg-primary)", edge: isScrolled.value }));
</script>

<template>
  <header ref="headerElement" class="sticky top-0 z-sticky flex items-center gap-2.5 px-4 pt-safe-4 pb-4">
    <!-- Frosted backdrop layer positioned behind header controls inside the sticky stacking context. -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 -z-10 border-b transition-[border-color] duration-state ease-standard"
      :style="barStyle"
      :data-scrolled="isScrolled ? 'true' : 'false'"
    />
    <SIconButton v-if="enableBackButton" variant="ghost" size="md" :aria-label="$t('header-back')" @click="goBack">
      <PhArrowLeft class="text-base-fg-brand" />
    </SIconButton>
    <!-- This box keeps its width while a page loads its title. `empty:hidden` removes the empty heading for that time. -->
    <div class="min-w-0 grow">
      <h1 class="text-base font-medium wrap-break-word text-base-text-primary empty:hidden"><slot /></h1>
    </div>
    <SIconButton v-if="enableCloseButton" variant="ghost" size="md" :aria-label="$t('header-close')" @click="close">
      <PhX class="text-base-fg-brand" />
    </SIconButton>
    <slot name="right" />
  </header>
</template>
