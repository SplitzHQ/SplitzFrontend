<script setup lang="ts">
import { PhUsers } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { useTemplateRef, watch, type ComponentPublicInstance } from "vue";
import { RouterLink } from "vue-router";

import type { HomeGroupSummary } from "@/pages/HomePage/balances";

import HomeGroupRow from "./HomeGroupRow.vue";

/**
 * Animated list of group rows on `HomePage`, followed by a trailing Create group action row.
 * Pins leaving rows to their pre-removal `offsetTop` so multiple rows leaving during search filtering fade out in place.
 */
export interface HomeGroupListProps {
  groups: readonly HomeGroupSummary[];
}

const props = defineProps<HomeGroupListProps>();

const emit = defineEmits<{
  createGroup: [];
}>();

const { $t } = useFluent();

/**
 * Tailwind classes for interactive group rows on `HomePage`, with `py-3` padding matching `HomeGroupsSkeleton`.
 * Uses negative horizontal margins (`-mx-2 px-2`) so hover and pressed backgrounds extend 8px past aligned content.
 */
const GROUP_ROW_CLASS = [
  "-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 touch-manipulation",
  "[transition:background-color_var(--motion-duration-hover-in)_var(--motion-easing-standard),scale_var(--motion-duration-sheet)_var(--motion-easing-sheet)]",
  "active:[transition:background-color_var(--motion-duration-hover-in)_var(--motion-easing-standard),scale_var(--motion-duration-container)_var(--motion-easing-standard)]",
  "hover:bg-comp-row-bg-hover active:bg-comp-row-bg-pressed active:scale-98",
  "motion-reduce:active:scale-100 [:root[data-reduce-motion]_&]:active:scale-100",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-border-brand-solid",
].join(" ");

const groupList = useTemplateRef<ComponentPublicInstance>("groupList");
/** Pre-update `offsetTop` per `groupId` so simultaneously leaving rows stay pinned instead of collapsing to `top: 0`. */
const rowOffsetTopByGroupId = new Map<string, number>();

watch(
  () => props.groups,
  () => {
    rowOffsetTopByGroupId.clear();
    const rowElements = (groupList.value?.$el as HTMLElement | undefined)?.children ?? [];
    for (const row of rowElements) {
      const { groupId } = (row as HTMLElement).dataset;
      if (groupId) rowOffsetTopByGroupId.set(groupId, (row as HTMLElement).offsetTop);
    }
  },
  { flush: "pre" }
);

/** Pins a leaving `<li>` (`position: absolute`) to its pre-removal vertical offset during fade-out. */
function pinLeavingRow(row: Element): void {
  const element = row as HTMLElement;
  element.style.top = `${rowOffsetTopByGroupId.get(element.dataset.groupId ?? "") ?? element.offsetTop}px`;
}
</script>

<template>
  <TransitionGroup ref="groupList" tag="ul" name="group-row" class="relative" @before-leave="pinLeavingRow">
    <li v-for="group in groups" :key="group.groupId" :data-group-id="group.groupId">
      <HomeGroupRow :group="group" :row-class="GROUP_ROW_CLASS" />
    </li>

    <!-- Trailing Create group row keeps group creation accessible once `HomeEmptyState` is no longer shown. -->
    <li key="create-group">
      <RouterLink
        :to="{ name: 'createGroup' }"
        :class="GROUP_ROW_CLASS"
        data-testid="home-create-group"
        @click="emit('createGroup')"
      >
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-base-border-secondary text-util-color-brand-700"
        >
          <PhUsers class="size-5" />
        </div>
        <p class="min-w-0 flex-1 truncate text-base font-semibold text-base-text-primary">
          {{ $t("home-button-create-group") }}
        </p>
      </RouterLink>
    </li>
  </TransitionGroup>
</template>

<style scoped>
/* Leaving rows fade out in place without horizontal slide so rapid search typing stays calm. */
.group-row-move {
  transition: transform var(--motion-duration-container) var(--motion-easing-standard);
}

.group-row-enter-active {
  transition:
    opacity var(--motion-duration-state) var(--motion-easing-enter),
    transform var(--motion-duration-state) var(--motion-easing-enter);
}

.group-row-leave-active {
  position: absolute;
  width: 100%;
  pointer-events: none;
  transition: opacity var(--motion-duration-exit) var(--motion-easing-exit);
}

.group-row-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.group-row-leave-to {
  opacity: 0;
}
</style>
