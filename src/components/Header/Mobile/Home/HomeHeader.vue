<script setup lang="ts">
import { PhMagnifyingGlass, PhSlidersHorizontal } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed, useTemplateRef, type ComponentPublicInstance } from "vue";

import BrandHomeLogo from "@/components/BrandWordmark/BrandHomeLogo.vue";
import AvatarMenu from "@/components/Notification/AvatarMenu.vue";
import NotificationBadge from "@/components/Notification/NotificationBadge.vue";
import NotificationBell from "@/components/Notification/NotificationBell.vue";
import { BUTTON_ROOT_CLASS } from "@/components/SButton/button";
import SButtonBase from "@/components/SButton/SButtonBase.vue";
import SIconButton from "@/components/SButton/SIconButton.vue";

import HomeSearchBar from "./HomeSearchBar.vue";
import { FROSTED_HEADER_BG, useHeaderCollapse } from "./use-header-collapse";

/**
 * Collapsing sticky header for `HomePage`.
 * Keeps the brand mark, notification bell, and profile menu on a frosted top bar while scrolling collapses the search
 * bar into a search icon button and scrubs `BrandHomeLogo` into the standalone glyph. Tapping the collapsed search icon
 * scrolls back to the top and focuses the search input.
 */
const keyword = defineModel<string>({ default: "" });

export interface HomeHeaderProps {
  /**
   * Number of active filters. When greater than zero, the filter button switches to a secondary brand fill and shows
   * a brand count badge.
   */
  filterCount?: number;
}

const { filterCount = 0 } = defineProps<HomeHeaderProps>();

const emit = defineEmits<{
  /** Fires when the user taps the filter button inside the search field. */
  openFilter: [];
}>();

const { $t } = useFluent();

const isFilterActive = computed(() => filterCount > 0);

/**
 * Resting surface classes for the idle filter button inside `HomeSearchBar`.
 * When a filter is active, `SButtonBase` uses `variant="secondary"` instead, which supplies the matching brand fill
 * and primary icon color directly (see "Search filter" in `src/components/Header/header.usage.ts`).
 */
const HOME_FILTER_BUTTON_IDLE_CLASS =
  "bg-comp-search-filter-bg hover:bg-comp-search-filter-bg-hover active:bg-comp-search-filter-bg-pressed";

const headerRoot = useTemplateRef<HTMLElement>("headerRoot");
const topBarElement = useTemplateRef<HTMLElement>("topBarElement");
const searchRowElement = useTemplateRef<HTMLElement>("searchRowElement");
const morphOverlayElement = useTemplateRef<HTMLElement>("morphOverlayElement");
const collapsedSearchButton = useTemplateRef<ComponentPublicInstance>("collapsedSearchButton");
const homeLogo = useTemplateRef<InstanceType<typeof BrandHomeLogo>>("homeLogo");

const {
  expandAndFocusSearch,
  frostedBarStyle,
  isCollapsedIconVisible,
  isMorphStarted,
  maxBarExtensionPx,
  pillEndCapSizeStyle,
} = useHeaderCollapse({
  collapsedSearchButton,
  headerRoot,
  homeLogo,
  morphOverlayElement,
  searchRowElement,
  topBarElement,
});
</script>

<template>
  <div ref="headerRoot" class="contents">
    <div
      ref="topBarElement"
      class="sticky top-0 isolate z-10 flex items-center justify-between px-4 pt-safe-4 pb-3"
      :style="{ '--bar-extend-max': `${maxBarExtensionPx}px` }"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 bottom-0 -z-10 border-b transition-[border-color] duration-state ease-standard"
        :style="frostedBarStyle"
      />

      <!--
        Stand-in proxy for the search bar while `0 < collapseProgress < 1` (the real search row hides in parallel).
        Split into two semicircular end-caps and a 1px center strip scaled horizontally, overlapping by `0.5px` so the
        pill shrinks on the compositor without subpixel seams.
      -->
      <div
        ref="morphOverlayElement"
        v-show="isMorphStarted && !isCollapsedIconVisible"
        class="pointer-events-none absolute top-0 left-0 z-10 h-0 w-0"
        aria-hidden="true"
        inert
      >
        <div data-morph="frame">
          <span
            data-morph="left"
            :style="pillEndCapSizeStyle"
            class="absolute top-0 left-0 origin-top-left rounded-l-full border border-r-0 border-base-border-muted bg-base-bg-primary_alt"
          />
          <span
            data-morph="mid"
            :style="{ height: pillEndCapSizeStyle.height }"
            class="absolute top-0 left-0 w-px origin-top-left border-y border-base-border-muted bg-base-bg-primary_alt"
          />
          <span
            data-morph="right"
            :style="pillEndCapSizeStyle"
            class="absolute top-0 left-0 origin-top-left rounded-r-full border border-l-0 border-base-border-muted bg-base-bg-primary_alt"
          />
        </div>
        <!-- Cross-fade a brand-tinted icon over the placeholder icon to avoid repainting stroke colors mid-scroll. -->
        <span data-morph="icon" class="absolute top-0 left-0 size-5">
          <PhMagnifyingGlass class="absolute inset-0 size-5 text-base-fg-placeholder" />
          <PhMagnifyingGlass data-morph="tint" class="absolute inset-0 size-5 text-util-color-brand-700 opacity-0" />
        </span>
        <span
          data-morph="text"
          class="absolute top-0 left-0 text-base leading-5 font-normal whitespace-nowrap text-base-text-placeholder"
        >
          {{ $t("home-search-placeholder") }}
        </span>
        <span data-morph="filter" class="absolute top-0 left-0 flex">
          <button type="button" :class="BUTTON_ROOT_CLASS" tabindex="-1">
            <SButtonBase
              :variant="isFilterActive ? 'secondary' : 'ghost'"
              size="sm"
              icon-only
              :class="isFilterActive ? undefined : HOME_FILTER_BUTTON_IDLE_CLASS"
            >
              <template #icon-left>
                <PhSlidersHorizontal :class="isFilterActive ? undefined : 'text-base-fg-brand'" />
              </template>
            </SButtonBase>
          </button>
        </span>
      </div>

      <h1><BrandHomeLogo ref="homeLogo" /></h1>
      <!-- Keep top-bar actions stacked above the morphing search proxy (`z-20` over `z-10`). -->
      <div class="relative z-20 flex items-center gap-1">
        <SIconButton
          ref="collapsedSearchButton"
          variant="ghost"
          size="md"
          :aria-label="$t('home-search-placeholder')"
          :aria-hidden="!isCollapsedIconVisible"
          :tabindex="isCollapsedIconVisible ? undefined : -1"
          :class="isCollapsedIconVisible ? undefined : 'pointer-events-none opacity-0'"
          data-testid="home-search-icon"
          @click="expandAndFocusSearch"
        >
          <PhMagnifyingGlass class="text-util-color-brand-700" />
        </SIconButton>
        <NotificationBell />
        <!-- Match the 40px width of `NotificationBell` so the 32px avatar has even hit spacing. -->
        <div class="flex size-10 items-center justify-center">
          <AvatarMenu />
        </div>
      </div>
    </div>

    <div
      ref="searchRowElement"
      class="px-4 pb-4"
      :style="{
        backgroundColor: FROSTED_HEADER_BG,
        opacity: isMorphStarted ? 0 : undefined,
      }"
    >
      <HomeSearchBar v-model="keyword">
        <template #action>
          <!-- Keep a relative wrapper so `NotificationBadge` anchors to the button corner. -->
          <div class="relative flex">
            <button
              type="button"
              :class="BUTTON_ROOT_CLASS"
              :aria-label="$t('home-filter-button', { count: filterCount })"
              aria-haspopup="dialog"
              data-testid="home-filter"
              @click="emit('openFilter')"
            >
              <SButtonBase
                :variant="isFilterActive ? 'secondary' : 'ghost'"
                size="sm"
                icon-only
                :class="isFilterActive ? undefined : HOME_FILTER_BUTTON_IDLE_CLASS"
              >
                <template #icon-left>
                  <PhSlidersHorizontal :class="isFilterActive ? undefined : 'text-base-fg-brand'" />
                </template>
              </SButtonBase>
            </button>
            <NotificationBadge :count="filterCount" tone="brand" class="-top-1 -right-1" />
          </div>
        </template>
      </HomeSearchBar>
    </div>
  </div>
</template>
