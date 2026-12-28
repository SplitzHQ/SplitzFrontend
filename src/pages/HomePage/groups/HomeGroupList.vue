<script setup lang="ts">
import { PhUsers } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { useTemplateRef, watch, type ComponentPublicInstance } from "vue";
import { RouterLink } from "vue-router";

import { LIST_ROW_CLASS } from "@/components/ListRow/list-row";
import ListRowContent from "@/components/ListRow/ListRowContent.vue";
import type { HomeGroupSummary } from "@/pages/HomePage/balances";

import HomeGroupRow from "./HomeGroupRow.vue";

/**
 * Animated list of group rows on `HomePage`, optionally followed by a trailing Create group action row.
 * Pins leaving rows to their pre-removal `offsetTop` so multiple rows leaving during search or filter updates fade out in place.
 */
export interface HomeGroupListProps {
  groups: readonly HomeGroupSummary[];
  /** Shows the trailing Create group row. Hidden while a filter is active because it is not a matching group. */
  showCreateGroup?: boolean;
}

const props = withDefaults(defineProps<HomeGroupListProps>(), {
  showCreateGroup: true,
});

const emit = defineEmits<{
  createGroup: [];
}>();

const { $t } = useFluent();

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
      <HomeGroupRow :group="group" />
    </li>

    <!-- Trailing Create group row keeps group creation reachable when unfiltered. -->
    <li v-if="showCreateGroup" key="create-group">
      <RouterLink
        :to="{ name: 'createGroup' }"
        :class="LIST_ROW_CLASS"
        data-testid="home-create-group"
        @click="emit('createGroup')"
      >
        <ListRowContent>
          <template #title>{{ $t("home-button-create-group") }}</template>
          <template #leading>
            <div
              class="flex size-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-base-border-secondary text-util-color-brand-700"
            >
              <PhUsers class="size-5" />
            </div>
          </template>
        </ListRowContent>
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
