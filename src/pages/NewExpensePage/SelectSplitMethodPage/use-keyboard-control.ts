import { ref, watch } from "vue";

import { clampAmount, type AmountLimitOptions } from "@/libs/amount-limit";
import { useTransactionStore } from "@/stores/transaction";
import type { SplitMethod } from "@/types/split-method";

const keyboardValue = ref("0");
const focusedInputUserId = ref<string | null>(null);

/** Shares the active split input string between member rows and the on-screen keyboard, clamping values on write. */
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

  /** Returns the decimal and sign limits for the active split method. */
  const getLimitOptions = (method: SplitMethod): AmountLimitOptions => {
    switch (method) {
      case "shares":
        return { allowNegative: false, maxDecimals: 0 };
      case "percentage":
        return { allowNegative: false, maxDecimals: 2 };
      case "adjustment":
        return { allowNegative: true, maxDecimals: transactionStore.amountDecimals };
      case "custom":
      case "equally":
        return { allowNegative: false, maxDecimals: transactionStore.amountDecimals };
    }
  };

  watch(keyboardValue, (newValue) => {
    const userId = focusedInputUserId.value;
    if (!userId) return;

    const details = getSplitDetails(transactionStore.splitMethod);
    if (!details) return;

    const clamped = clampAmount(newValue, getLimitOptions(transactionStore.splitMethod));
    details[userId] = clamped === 0 ? undefined : clamped;
  });

  /** Focuses a member's split input and loads their saved value into the keyboard. */
  const setFocusedInputUserId = (userId: string | null) => {
    focusedInputUserId.value = userId;
    if (!userId) return;

    const details = getSplitDetails(transactionStore.splitMethod);
    keyboardValue.value = String(details?.[userId] ?? 0);
  };

  return {
    focusedInputUserId,
    keyboardValue,
    setFocusedInputUserId,
  };
};
