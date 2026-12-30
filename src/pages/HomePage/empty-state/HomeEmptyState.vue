<script setup lang="ts">
import { PhPlus, PhUsers } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { computed } from "vue";

import SButton from "@/components/SButton/SButton.vue";
import { useUserStore } from "@/stores/user";

import EmptyStateBackground from "./EmptyStateBackground.vue";

const userStore = useUserStore();

const hasFriends = computed(() => (userStore.user?.friends?.length ?? 0) > 0);

const { $t } = useFluent();

const emit = defineEmits<{
  addExpense: [];
  createGroup: [];
}>();
</script>

<template>
  <div class="flex grow flex-col items-center">
    <div class="grow-2" />

    <div class="flex w-full flex-col items-center gap-8">
      <div class="flex w-full flex-col items-center gap-10">
        <EmptyStateBackground />
        <div class="flex flex-col items-center gap-2 text-center">
          <h2 class="text-display-xs font-medium text-base-text-primary">
            {{ $t("home-empty-state-title") }}
          </h2>
          <p class="text-base font-normal text-base-text-secondary">
            {{ $t("home-empty-state-description") }}
          </p>
        </div>
      </div>

      <div class="flex w-full flex-col gap-3">
        <SButton variant="primary" size="xl" class="w-full" @click="emit('createGroup')">
          <template #icon-left>
            <PhUsers />
          </template>
          {{ $t("home-button-create-group") }}
        </SButton>

        <SButton v-if="hasFriends" variant="secondary" size="xl" class="w-full" @click="emit('addExpense')">
          <template #icon-left>
            <PhPlus />
          </template>
          {{ $t("home-button-record-expense") }}
        </SButton>
      </div>
    </div>

    <div class="grow-3" />
  </div>
</template>
