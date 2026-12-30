<script setup lang="ts">
import { PhCheck, PhForkKnife, PhImageSquare, PhMapPin, PhPencil } from "@phosphor-icons/vue";
import { useFluent } from "fluent-vue";
import { storeToRefs } from "pinia";
import { computed, ref, type Component } from "vue";

import HeaderMobileSecondary from "@/components/Header/Mobile/Secondary/HeaderMobileSecondary.vue";
import Layout from "@/components/Layout/Layout.vue";
import Notice from "@/components/Notice/Notice.vue";
import SButton from "@/components/SButton/SButton.vue";
import StatusBadge from "@/components/StatusBadge/StatusBadge.vue";
import { getCategory } from "@/libs/categories";
import { useRouterHistoryStore } from "@/stores/routing-history";
import { useTransactionStore } from "@/stores/transaction";

import AddExpenseDetailsSheet from "./AddExpenseDetailsSheet.vue";
import ColoredButton from "./ColoredButton.vue";
import GroupCard from "./GroupCard.vue";
import SelectCategorySheet from "./SelectCategorySheet.vue";
import TransactionInfoCard from "./TransactionInfoCard.vue";

interface QuickDetailAction {
  buttonClass: string;
  icon: Component;
  iconClass: string;
  labelClass: string;
  labelKey: string;
  onClick: () => void;
}

const { $t } = useFluent();
const routerHistoryStore = useRouterHistoryStore();

const transactionStore = useTransactionStore();
const { receiptId, transaction } = storeToRefs(transactionStore);
const showDetailsSheet = ref(false);
const showCategorySheet = ref(false);
const isSubmitting = ref(false);
const saveFailed = ref(false);

const selectedCategory = computed({
  get: () => getCategory(transaction.value.icon),
  set: (next) => {
    transaction.value.icon = next;
  },
});

// Keep full Tailwind palette class strings static so Tailwind includes every utility.
const quickDetailActions: QuickDetailAction[] = [
  {
    buttonClass:
      "bg-comp-palette-clearblue-fill hover:bg-comp-palette-clearblue-fill-hover active:bg-comp-palette-clearblue-fill-pressed",
    icon: PhPencil,
    iconClass: "text-comp-palette-clearblue-icon",
    labelClass: "text-comp-palette-clearblue-label",
    labelKey: "new-expense-review-button-name",
    onClick: () => {
      showDetailsSheet.value = true;
    },
  },
  {
    buttonClass:
      "bg-comp-palette-purple-fill hover:bg-comp-palette-purple-fill-hover active:bg-comp-palette-purple-fill-pressed",
    icon: PhForkKnife,
    iconClass: "text-comp-palette-purple-icon",
    labelClass: "text-comp-palette-purple-label",
    labelKey: "new-expense-review-button-category",
    onClick: () => {
      showCategorySheet.value = true;
    },
  },
  {
    buttonClass:
      "bg-comp-palette-leaf-fill hover:bg-comp-palette-leaf-fill-hover active:bg-comp-palette-leaf-fill-pressed",
    icon: PhMapPin,
    iconClass: "text-comp-palette-leaf-icon",
    labelClass: "text-comp-palette-leaf-label",
    labelKey: "new-expense-review-button-location",
    onClick: () => {
      showDetailsSheet.value = true;
    },
  },
  {
    buttonClass:
      "bg-comp-palette-rosered-fill hover:bg-comp-palette-rosered-fill-hover active:bg-comp-palette-rosered-fill-pressed",
    icon: PhImageSquare,
    iconClass: "text-comp-palette-rosered-icon",
    labelClass: "text-comp-palette-rosered-label",
    labelKey: "new-expense-review-button-receipt",
    onClick: () => {
      showDetailsSheet.value = true;
    },
  },
];

async function handleComplete() {
  if (isSubmitting.value) return;

  try {
    isSubmitting.value = true;
    saveFailed.value = false;
    await transactionStore.saveTransaction();
    // Clean up transaction store after saving.
    transactionStore.resetTransactionStore();
    // Navigate back to the pre-flow route after successful submission.
    routerHistoryStore.restoreSnapshot();
  } catch (error) {
    console.error("Error saving transaction:", error);
    saveFailed.value = true;
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <Layout>
    <template #header>
      <HeaderMobileSecondary :enable-back-button="true" :enable-close-button="true">
        {{ $t("new-expense-review-title") }}
      </HeaderMobileSecondary>
    </template>
    <template #default="layoutAttrs">
      <div v-bind="layoutAttrs" class="flex flex-col gap-10">
        <div class="flex flex-col items-center gap-3">
          <StatusBadge tone="success"><PhCheck /></StatusBadge>
          <div class="text-base font-medium text-base-text-brand">{{ $t("new-expense-review-expense-added-to") }}</div>
          <GroupCard v-if="transaction.groupId" />
        </div>
        <div class="flex flex-col gap-10">
          <div class="flex flex-col gap-4">
            <Notice v-if="receiptId" tone="info" data-test="receipt-check">
              <p>{{ $t("new-expense-review-receipt-check") }}</p>
            </Notice>
            <TransactionInfoCard />
          </div>
          <div class="flex flex-col gap-6">
            <div class="flex flex-col gap-2">
              <Notice v-if="saveFailed" tone="error" announce data-test="save-expense-error">
                <p>{{ $t("new-expense-review-error-saving-transaction") }}</p>
              </Notice>
              <SButton variant="primary" size="xl" :disabled="isSubmitting" @click="handleComplete">
                {{ $t("new-expense-review-actions-done") }}
              </SButton>
              <SButton variant="secondary" size="xl" @click="showDetailsSheet = true">
                {{ $t("new-expense-review-actions-add-details") }}
              </SButton>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <ColoredButton
                v-for="action in quickDetailActions"
                :key="action.labelKey"
                :class="action.buttonClass"
                @click="action.onClick"
              >
                <template #icon>
                  <component :is="action.icon" :class="action.iconClass" />
                </template>
                <template #label>
                  <span :class="action.labelClass">{{ $t(action.labelKey) }}</span>
                </template>
              </ColoredButton>
            </div>
          </div>
        </div>
        <AddExpenseDetailsSheet v-model="showDetailsSheet" />
        <SelectCategorySheet v-model="showCategorySheet" v-model:category="selectedCategory" />
      </div>
    </template>
  </Layout>
</template>
