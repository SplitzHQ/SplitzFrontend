import { useQueryCache } from "@pinia/colada";
import { Big } from "big.js";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

import {
  TransactionApi,
  type ReceiptDto,
  type SplitzUserReducedDto,
  type TransactionBalanceInputDto,
  type TransactionDraftInputDto,
  type TransactionDto,
  type TransactionInputDto,
} from "@/backend";
import config from "@/backend/config";
import { resolveAssetUrl } from "@/libs/asset-url";
import { getCategory } from "@/libs/categories";
import { currencyFractionDigits } from "@/libs/format-currency";
import type { SplitMethod } from "@/types/split-method";

/** Allowed rounding error when checking that split percentages total 100%. */
const PERCENTAGE_TOLERANCE = 0.01;

/** Sums member amounts without converting decimal shares back to numbers. */
function sumAmounts(amounts: Record<string, Big>): Big {
  return Object.values(amounts).reduce((sum, amount) => sum.plus(amount), new Big(0));
}

/** Assigns whole currency units in member order, spreading larger differences across all members. */
function distributeRemainder(amounts: Record<string, Big>, memberIds: string[], total: Big, decimals: number): void {
  let remaining = total.minus(sumAmounts(amounts));
  if (remaining.eq(0)) return;

  const unit = new Big(10).pow(-decimals);
  const average = remaining.div(memberIds.length).round(decimals, Big.roundHalfUp);
  const step = average.eq(0) ? (remaining.lt(0) ? unit.neg() : unit) : average;

  for (const memberId of memberIds) {
    const last = memberId === memberIds[memberIds.length - 1] || remaining.abs().lte(step.abs());
    const change = last ? remaining : step;
    amounts[memberId] = amounts[memberId].plus(change);
    if (last) break;
    remaining = remaining.minus(change);
  }
}

export const useTransactionStore = defineStore("transaction", () => {
  const queryCache = useQueryCache();

  const transaction = ref<Omit<TransactionDraftInputDto, "amount"> & { amount?: number }>({
    amount: 0,
    currency: "USD",
    userId: "",
  });
  const transactionId = ref<string | undefined>(undefined);
  const previewPhotoBase64 = ref<string | undefined>(undefined);
  /** The receipt recognition this expense was prefilled from; sent with the save so the backend links them. */
  const receiptId = ref<string | undefined>(undefined);

  /**
   * Prefills the draft from a recognized receipt. Copies only populated fields so a partial recognition result
   * keeps anything the user already typed.
   */
  const applyReceiptRecognition = (recognition: ReceiptDto) => {
    receiptId.value = recognition.receiptId;

    const amount = recognition.amount === undefined ? Number.NaN : Number.parseFloat(recognition.amount);
    if (Number.isFinite(amount) && amount > 0) {
      transaction.value.amount = amount;
    }
    if (recognition.currency) {
      transaction.value.currency = recognition.currency;
    }
    if (recognition.name) {
      transaction.value.name = recognition.name;
    }
    if (recognition.category) {
      transaction.value.icon = getCategory(recognition.category);
    }
    if (recognition.transactionTime) {
      transaction.value.transactionTime = recognition.transactionTime;
    }
    if (recognition.location) {
      transaction.value.geoCoordinate = recognition.location;
    }
    const firstImage = recognition.images?.[0];
    if (firstImage) {
      previewPhotoBase64.value = resolveAssetUrl(firstImage);
    }
  };

  /**
   * Decimal places for the draft's currency (0 for JPY, 2 for USD, 3 for KWD).
   * Shared by the keyboard, split rounding, and save payload so all three round consistently.
   */
  const amountDecimals = computed(() => currencyFractionDigits(transaction.value.currency ?? "USD"));
  const draftTotal = computed(() => {
    const amount = transaction.value.amount ?? 0;
    return new Big(Number.isFinite(amount) ? amount : 0);
  });

  const members = ref<SplitzUserReducedDto[]>([]);
  const paidBy = ref<string>();
  const includedMembersId = ref<string[]>([]);
  const sortedIncludedMembersId = computed(() => [...includedMembersId.value].sort());
  const excludedMembersId = computed(() =>
    members.value.map((member) => member.id).filter((id) => !includedMembersId.value.includes(id))
  );

  const addToIncludedMembers = (memberId: string) => {
    if (!includedMembersId.value.includes(memberId)) {
      includedMembersId.value.push(memberId);
    }
  };

  const removeFromIncludedMembers = (memberId: string) => {
    const index = includedMembersId.value.indexOf(memberId);
    if (index !== -1) {
      includedMembersId.value.splice(index, 1);
    }
  };

  const splitMethod = ref<SplitMethod>("equally");
  const splitByPercentageDetails = ref<Record<string, number | undefined>>({});
  const splitBySharesDetails = ref<Record<string, number | undefined>>({});
  const splitByAdjustmentDetails = ref<Record<string, number | undefined>>({});
  const splitByCustomDetails = ref<Record<string, number | undefined>>({});

  /** Amount left to split equally after reserving each member's adjustment. */
  const unadjustedTotal = computed(() =>
    sortedIncludedMembersId.value.reduce(
      (sum, id) => sum.minus(splitByAdjustmentDetails.value[id] ?? 0),
      draftTotal.value
    )
  );

  /** Preserves custom amounts and distributes rounding remainders only for calculated shares. */
  const decimalSplitAmount = computed(() => {
    const amounts: Record<string, Big> = {};
    const memberIds = sortedIncludedMembersId.value;
    if (memberIds.length === 0) return amounts;

    const total = draftTotal.value;
    const decimals = amountDecimals.value;
    switch (splitMethod.value) {
      case "equally":
      case "adjustment": {
        const adjusted = splitMethod.value === "adjustment";
        const base = (adjusted ? unadjustedTotal.value : total).div(memberIds.length).round(decimals, Big.roundDown);
        for (const id of memberIds) {
          amounts[id] = adjusted ? base.plus(splitByAdjustmentDetails.value[id] ?? 0) : base;
        }
        break;
      }
      case "percentage": {
        for (const id of memberIds) {
          const percentage = splitByPercentageDetails.value[id];
          const share = percentage === undefined ? total.div(memberIds.length) : total.times(percentage).div(100);
          amounts[id] = share.round(decimals, Big.roundDown);
        }
        break;
      }
      case "shares": {
        const weights = splitBySharesDetails.value;
        const totalWeight = memberIds.reduce((sum, id) => sum.plus(weights[id] ?? 1), new Big(0));
        if (totalWeight.lte(0)) return amounts;
        for (const id of memberIds) {
          amounts[id] = total
            .times(weights[id] ?? 1)
            .div(totalWeight)
            .round(decimals, Big.roundDown);
        }
        break;
      }
      case "custom": {
        for (const id of memberIds) {
          amounts[id] = new Big(splitByCustomDetails.value[id] ?? 0);
        }
        return amounts;
      }
    }

    distributeRemainder(amounts, memberIds, total, decimals);
    return amounts;
  });

  /**
   * Converts the final split amounts as plain numbers for display purposes.
   * The display layer needs numeric shares for locale formatting. */
  const finalSplitAmount = computed(() =>
    Object.fromEntries(Object.entries(decimalSplitAmount.value).map(([id, share]) => [id, share.toNumber()]))
  );

  /** Checks that the amount, included members, final shares, and method-specific inputs are all valid. */
  const isUserInputValid = computed(() => {
    const total = draftTotal.value;
    const memberIds = sortedIncludedMembersId.value;
    if (total.lte(0) || memberIds.length === 0) return false;

    const amounts = decimalSplitAmount.value;
    // Reject fractions that would change when the balances are formatted for the API.
    if (!memberIds.every((id) => amounts[id]?.gt(0) && amounts[id].eq(amounts[id].round(amountDecimals.value))))
      return false;
    if (!sumAmounts(amounts).eq(total)) return false;

    switch (splitMethod.value) {
      case "custom":
      case "equally":
        return true;
      case "percentage": {
        const defaultPercentage = new Big(100).div(memberIds.length);
        const totalPercentage = memberIds.reduce(
          (sum, id) => sum.plus(splitByPercentageDetails.value[id] ?? defaultPercentage),
          new Big(0)
        );
        return totalPercentage.minus(100).abs().lt(PERCENTAGE_TOLERANCE);
      }
      case "shares":
        return memberIds.every((memberId) => {
          const shares = splitBySharesDetails.value[memberId] ?? 1;
          return shares > 0 && Number.isInteger(shares);
        });
      case "adjustment":
        return unadjustedTotal.value.gte(new Big(10).pow(-amountDecimals.value));
    }
  });

  const decreaseSplitByShares = (memberId: string) => {
    splitBySharesDetails.value[memberId] ??= 1;
    if (splitBySharesDetails.value[memberId] > 1) {
      splitBySharesDetails.value[memberId] -= 1;
    }
  };

  const increaseSplitByShares = (memberId: string) => {
    splitBySharesDetails.value[memberId] ??= 1;
    splitBySharesDetails.value[memberId] += 1;
  };

  /** Saves a new transaction or updates the existing one, then invalidates related group queries. */
  const saveTransaction = async (): Promise<TransactionDto> => {
    if (!transaction.value.amount || transaction.value.amount <= 0) {
      throw new Error("Transaction amount must be greater than 0");
    }
    if (includedMembersId.value.length === 0) {
      throw new Error("At least one member must be included in the transaction");
    }
    if (!paidBy.value) {
      throw new Error("Paid by user must be specified");
    }
    if (!isUserInputValid.value) {
      throw new Error("Split details are not valid");
    }

    const groupId = transaction.value.groupId;
    if (!groupId) {
      throw new Error("Group ID must be specified");
    }

    const decimals = amountDecimals.value;
    const totalAmount = draftTotal.value;
    const currency = transaction.value.currency ?? "USD";

    if (!transaction.value.name || transaction.value.name.trim() === "") {
      transaction.value.name = `Expense - ${currency} ${totalAmount.toFixed(decimals)}`;
    }

    const api = new TransactionApi(config);

    // Positive balance means the member paid more than their share; negative means they owe money.
    const payerId = paidBy.value;
    const balances: TransactionBalanceInputDto[] = Object.entries(decimalSplitAmount.value).map(([userId, share]) => ({
      balance: (payerId === userId ? totalAmount.minus(share) : share.neg()).toFixed(decimals),
      transactionId: transactionId.value,
      userId,
    }));

    // Include the payer when they covered the expense without taking a share of the split.
    if (!(payerId in decimalSplitAmount.value)) {
      balances.push({
        balance: totalAmount.toFixed(decimals),
        transactionId: transactionId.value,
        userId: payerId,
      });
    }

    // Prefill timestamps while preserving dates read from a receipt.
    transaction.value.createTime ??= new Date();
    transaction.value.transactionTime ??= new Date();

    const transactionInput: TransactionInputDto = {
      amount: totalAmount.toFixed(decimals),
      balances,
      createTime: transaction.value.createTime,
      currency,
      geoCoordinate: transaction.value.geoCoordinate,
      groupId,
      icon: transaction.value.icon ?? "default",
      name: transaction.value.name,
      receiptId: receiptId.value,
      tags: transaction.value.tags ?? [],
      transactionId: transactionId.value,
      transactionTime: transaction.value.transactionTime,
    };

    let result: TransactionDto;
    if (transactionId.value) {
      await api.updateTransaction({
        transactionId: transactionId.value,
        transactionInputDto: transactionInput,
      });
      // `updateTransaction` returns void, so fetch the updated record afterward.
      result = await api.getTransaction({ id: transactionId.value });
    } else {
      result = await api.addTransaction({
        transactionInputDto: transactionInput,
      });
      transactionId.value = result.transactionId;
    }

    await queryCache.invalidateQueries({ key: ["getGroupTransactions", groupId] });
    await queryCache.invalidateQueries({ key: ["getGroup", groupId] });
    await queryCache.invalidateQueries({ key: ["getGroups"] });

    return result;
  };

  const uploadTransactionReceipt = async (file: Blob): Promise<void> => {
    if (!transactionId.value) {
      await saveTransaction();
    }

    if (!transactionId.value) {
      throw new Error("Transaction ID is required to upload receipt, cannot find transaction ID after saving.");
    }

    const api = new TransactionApi(config);
    await api.uploadTransactionReceipt({
      file,
      id: transactionId.value,
    });
  };

  const resetTransactionStore = () => {
    transaction.value = {
      amount: 0,
      currency: "USD",
      userId: "",
    };
    transactionId.value = undefined;
    previewPhotoBase64.value = undefined;
    receiptId.value = undefined;
    members.value = [];
    paidBy.value = undefined;
    includedMembersId.value = [];
    splitMethod.value = "equally";
    splitByPercentageDetails.value = {};
    splitBySharesDetails.value = {};
    splitByAdjustmentDetails.value = {};
    splitByCustomDetails.value = {};
  };

  return {
    addToIncludedMembers,
    amountDecimals,
    applyReceiptRecognition,
    decreaseSplitByShares,
    excludedMembersId,
    finalSplitAmount,
    includedMembersId,
    increaseSplitByShares,
    isUserInputValid,
    members,
    paidBy,
    previewPhotoBase64,
    receiptId,
    removeFromIncludedMembers,
    resetTransactionStore,
    saveTransaction,
    splitByAdjustmentDetails,
    splitByCustomDetails,
    splitByPercentageDetails,
    splitBySharesDetails,
    splitMethod,
    transaction,
    uploadTransactionReceipt,
  };
});
