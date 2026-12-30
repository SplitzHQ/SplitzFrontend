<script setup lang="ts">
import { PhBell, PhCaretRight, PhUserPlus } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import type { Component } from "vue";
import { useRouter } from "vue-router";

import Sheet from "@/components/Sheet/Sheet.vue";

/** Bottom sheet listing group-level actions such as inviting friends and notification overrides. */
export interface GroupSettingsSheetProps {
  groupId: string;
}

interface GroupSettingsSheetEvents {
  /** Fired when the user chooses to open the invite-friends sheet. */
  invite: [];
}

interface SettingActionItem {
  hintKey: string;
  icon: Component;
  onClick: () => void;
  testId: string;
  titleKey: string;
}

const model = defineModel<boolean>({ required: true });
const { groupId } = defineProps<GroupSettingsSheetProps>();
const emit = defineEmits<GroupSettingsSheetEvents>();

const { $t } = useFluent();
const router = useRouter();

function openInvite(): void {
  model.value = false;
  emit("invite");
}

function openNotifications(): void {
  model.value = false;
  void router.push({ name: "groupNotificationSettings", params: { groupId } });
}

const settingActions: SettingActionItem[] = [
  {
    hintKey: "group-settings-invite-hint",
    icon: PhUserPlus,
    onClick: openInvite,
    testId: "group-invite-friends",
    titleKey: "group-settings-invite",
  },
  {
    hintKey: "group-settings-notifications-hint",
    icon: PhBell,
    onClick: openNotifications,
    testId: "group-notification-settings",
    titleKey: "group-settings-notifications",
  },
];
</script>

<template>
  <Sheet v-model="model" :title="$t('group-settings-title')" detent="medium" :show-close-button="true">
    <div class="flex flex-col divide-y divide-base-border-muted overflow-hidden rounded-3xl">
      <button
        v-for="action in settingActions"
        :key="action.testId"
        type="button"
        class="flex w-full items-center gap-3 bg-base-bg-secondary px-4 py-3 text-left hover:bg-base-bg-active"
        :data-test="action.testId"
        @click="action.onClick"
      >
        <span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-base-bg-brand-subtle">
          <component :is="action.icon" class="size-5 text-base-text-brand" />
        </span>
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="text-base font-medium text-base-text-primary">{{ $t(action.titleKey) }}</span>
          <span class="text-xs text-base-text-muted">{{ $t(action.hintKey) }}</span>
        </span>
        <PhCaretRight class="size-5 shrink-0 text-base-text-muted" />
      </button>
    </div>
  </Sheet>
</template>
