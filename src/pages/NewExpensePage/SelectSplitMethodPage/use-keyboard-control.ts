import { computed, ref, watch } from "vue";

import { useTransactionStore } from "@/stores/transaction";
import type { SplitMethod } from "@/types/split-method";

const keyboardValue = ref(0);
const focusedInputUserId = ref<string | null>(null);

/** Shares the active split input value and decimal limit between member rows and the on-screen keyboard. */
export const useKeyboardControl = () => {
  const transactionStore = useTransactionStore();

  /** Returns the per-member value map for the given split method, or `null` when equal splits take no custom input. */
  const getSplitDetails = (method: SplitMethod): Record<string, number | undefined> | null => {
    switch (method) {
      case "percentage":
        return transactionStore.splitByPercentageDetails;
      case "shares":
        return transactionStore.splitBySharesDetails;
      case "adjustment":
        return transactionStore.splitByAdjustmentDetails;
      case "custom":
        return transactionStore.splitByCustomDetails;
      case "equally":
        return null;
    }
  };

  watch(keyboardValue, (newValue) => {
    const userId = focusedInputUserId.value;
    if (!userId) return;

    const details = getSplitDetails(transactionStore.splitMethod);
    if (!details) return;

    details[userId] = newValue === 0 ? undefined : newValue;
  });

  /**
   * Decimal places allowed on the keyboard for the current split method.
   * Shares use whole numbers, percentages allow two decimal places, and amounts follow the currency.
   */
  const keyboardDecimals = computed(() => {
    switch (transactionStore.splitMethod) {
      case "shares":
        return 0;
      case "percentage":
        return 2;
      case "adjustment":
      case "custom":
      case "equally":
        return transactionStore.amountDecimals;
    }
  });

  /** Focuses a member's split input and loads their saved value into the keyboard. */
  const setFocusedInputUserId = (userId: string | null) => {
    focusedInputUserId.value = userId;
    if (!userId) return;

    const details = getSplitDetails(transactionStore.splitMethod);
    keyboardValue.value = details?.[userId] ?? 0;
  };

  return {
    focusedInputUserId,
    keyboardDecimals,
    keyboardValue,
    setFocusedInputUserId,
  };
};
