<script setup lang="ts">
import { PhCaretRight, PhCheckCircle, PhCircle } from "@phosphor-icons/vue";

import Avatar from "@/components/Avatar/Avatar.vue";
import { LIST_ROW_CLASS, LIST_ROW_TEXT } from "@/components/ListRow/list-row";
import ListRowContent from "@/components/ListRow/ListRowContent.vue";
import SButtonBase from "@/components/SButton/SButtonBase.vue";

import type { UserListItem } from "./types";

const { title, items, selectedItemsId } = defineProps<{
  title: string;
  items: UserListItem[];
  selectedItemsId: string[];
}>();

defineEmits<{
  select: [id: string];
}>();
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-2">
      <div class="text-sm font-medium text-base-text-quaternary">{{ title }}</div>
    </div>
    <div class="flex flex-col">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        :class="[LIST_ROW_CLASS, 'cursor-pointer focus-visible:outline-offset-2']"
        :aria-pressed="item.__typename === 'UserListItemFriend' ? selectedItemsId.includes(item.id) : undefined"
        @click="$emit('select', item.id)"
      >
        <ListRowContent>
          <template #leading>
            <Avatar
              aria-hidden="true"
              :images="
                (item.__typename === 'UserListItemGroup' ? item.members : [item.friendUser]).map((member) => ({
                  src: member.photo,
                  alt: member.userName,
                }))
              "
              size="xs"
            />
          </template>
          <template #title>
            <template v-if="item.__typename === 'UserListItemGroup'">{{ item.name }}</template>
            <span v-else :class="{ 'text-util-color-brand-500': selectedItemsId.includes(item.id) }">
              {{ item.friendUser.userName }}
            </span>
          </template>
          <template v-if="item.__typename === 'UserListItemGroup' && item.members.length" #subtitle>
            <p :class="['truncate', LIST_ROW_TEXT.subtitle]">
              {{ item.members.map((member) => member.userName).join(", ") }}
            </p>
          </template>
          <template #trailing>
            <SButtonBase size="sm" variant="ghost" icon-only aria-hidden="true">
              <template #icon-left>
                <PhCaretRight v-if="item.__typename === 'UserListItemGroup'" />
                <Transition v-else name="fade">
                  <PhCheckCircle
                    v-if="selectedItemsId.includes(item.id)"
                    weight="fill"
                    class="absolute inset-0 size-full text-base-fg-brand"
                  />
                  <PhCircle v-else class="absolute inset-0" />
                </Transition>
              </template>
            </SButtonBase>
          </template>
        </ListRowContent>
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.fade {
  &-enter-active,
  &-leave-active {
    transition: opacity 0.1s ease-in-out;
  }
  &-enter-from,
  &-leave-to {
    opacity: 0;
  }
  &-enter-to,
  &-leave-from {
    opacity: 1;
  }
}
</style>
