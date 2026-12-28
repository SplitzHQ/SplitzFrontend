<script setup lang="ts">
import { PhCaretRight } from "@phosphor-icons/vue";
import { computed } from "vue";

import Avatar from "@/components/Avatar/Avatar.vue";
import { LIST_ROW_CLASS } from "@/components/ListRow/list-row";
import ListRowContent from "@/components/ListRow/ListRowContent.vue";
import SButtonBase from "@/components/SButton/SButtonBase.vue";
import SelectableRow from "@/components/SelectableRow/SelectableRow.vue";

import type { UserListItem, UserListItemGroup } from "./types";

/** Props for `UserList`. */
export interface UserListProps {
  /** Section heading shown above the rows. */
  title: string;
  /** Friends and groups rendered in this section. */
  items: UserListItem[];
  /** IDs of currently selected friends. */
  selectedItemsId: string[];
}

/**
 * Titled list of friends and groups on `SelectPeoplePage`.
 * Friend rows toggle selection with `SelectableRow`; group rows open the next step and have no selected state.
 */
const props = defineProps<UserListProps>();

const emit = defineEmits<{
  /** Fired with the item's ID when a friend is toggled or a group is chosen. */
  select: [id: string];
}>();

const selectedIds = computed(() => new Set(props.selectedItemsId));

/** Maps group members to the image objects `Avatar` expects. */
function groupAvatarImages(group: UserListItemGroup) {
  return group.members.map((member) => ({ alt: member.userName, src: member.photo }));
}

/** Formats group member names as a comma-separated subtitle. */
function formatGroupMembers(group: UserListItemGroup) {
  return group.members.map((member) => member.userName).join(", ");
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="text-sm font-medium text-base-text-quaternary">{{ props.title }}</div>
    <div class="flex flex-col gap-1">
      <template v-for="item in props.items" :key="item.id">
        <SelectableRow
          v-if="item.__typename === 'UserListItemFriend'"
          :selected="selectedIds.has(item.id)"
          @toggle="emit('select', item.id)"
        >
          <ListRowContent>
            <template #leading>
              <Avatar
                aria-hidden="true"
                :images="[{ src: item.friendUser.photo, alt: item.friendUser.userName }]"
                size="xs"
              />
            </template>
            <template #title>{{ item.friendUser.userName }}</template>
          </ListRowContent>
        </SelectableRow>

        <!-- Inset focus ring matches friend rows in the same list. -->
        <button
          v-else
          type="button"
          :class="[LIST_ROW_CLASS, 'focus-visible:-outline-offset-2']"
          @click="emit('select', item.id)"
        >
          <ListRowContent>
            <template #leading>
              <Avatar aria-hidden="true" :images="groupAvatarImages(item)" size="xs" />
            </template>
            <template #title>{{ item.name }}</template>
            <template v-if="item.members.length > 0" #subtitle>{{ formatGroupMembers(item) }}</template>
            <template #trailing>
              <!-- `SButtonBase` sets `flex: 1 1 auto`; `grow-0` keeps the caret compact at the end of the row. -->
              <SButtonBase size="sm" variant="ghost" icon-only aria-hidden="true" class="grow-0">
                <template #icon-left>
                  <PhCaretRight />
                </template>
              </SButtonBase>
            </template>
          </ListRowContent>
        </button>
      </template>
    </div>
  </div>
</template>
