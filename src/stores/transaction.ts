import { useQueryCache } from "@pinia/colada";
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
/** Upper bound on floating-point noise when comparing monetary totals. */
const DEFAULT_FLOAT_TOLERANCE = 0.001;

/** Rounds a value down to a multiple of `unit`, the smallest currency unit. */
function floorToUnit(value: number, unit: number): number {
  return Math.floor(value / unit) * unit;
}

/** Rounds a value to the nearest multiple of `unit`, the smallest currency unit. */
function roundToUnit(value: number, unit: number): number {
  return Math.round(value / unit) * unit;
}

/**
 * Distributes any rounding remainder across `memberIds` in steps of at least one currency unit
 * so the sum of split shares matches `totalAmount`.
 */
function distributeRemainder(
  amounts: Record<string, number>,
  memberIds: string[],
  totalAmount: number,
  unit: number
): void {
  const currentTotal = Object.values(amounts).reduce((sum, amount) => sum + amount, 0);
  const remainder = totalAmount - currentTotal;
  // Scale the tolerance below half a unit so 3-decimal currencies like KWD still distribute a 0.001 remainder.
  const tolerance = Math.min(DEFAULT_FLOAT_TOLERANCE, unit / 2);

  if (Math.abs(remainder) <= tolerance) return;

  const step = Math.sign(remainder) * Math.max(Math.abs(roundToUnit(remainder / memberIds.length, unit)), unit);
  let distributed = 0;

  for (let i = 0; i < memberIds.length; i++) {
    const remaining = remainder - distributed;
    if (Math.abs(remaining) <= tolerance || Math.sign(remaining) !== Math.sign(remainder)) break;

    const memberId = memberIds[i];
    if (i === memberIds.length - 1) {
      // Assign whatever remains to the last member so the total matches exactly.
      amounts[memberId] = roundToUnit(amounts[memberId] + remaining, unit);
    } else {
      amounts[memberId] = roundToUnit(amounts[memberId] + step, unit);
      distributed += step;
    }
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
  /** Smallest unit of the draft's currency (for example 0.01 for USD and 1 for JPY). */
  const amountUnit = computed(() => 10 ** -amountDecimals.value);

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

  /** Computes each included member's rounded share, distributing any rounding remainder so the shares sum to the total. */
  const finalSplitAmount = computed(() => {
    const totalAmount = transaction.value.amount ?? 0;
    const memberIds = sortedIncludedMembersId.value;
    if (memberIds.length === 0) return {};

    const unit = amountUnit.value;
    const amounts: Record<string, number> = {};

    switch (splitMethod.value) {
      case "equally": {
        const baseAmount = floorToUnit(totalAmount / memberIds.length, unit);
        for (const memberId of memberIds) {
          amounts[memberId] = baseAmount;
        }
        break;
      }
      case "percentage": {
        const defaultPercentage = 100 / memberIds.length;
        for (const memberId of memberIds) {
          const percentage = splitByPercentageDetails.value[memberId] ?? defaultPercentage;
          amounts[memberId] = floorToUnit((percentage / 100) * totalAmount, unit);
        }
        break;
      }
      case "shares": {
        const totalShares = memberIds.reduce((sum, memberId) => sum + (splitBySharesDetails.value[memberId] ?? 1), 0);
        for (const memberId of memberIds) {
          const shares = splitBySharesDetails.value[memberId] ?? 1;
          amounts[memberId] = floorToUnit((shares / totalShares) * totalAmount, unit);
        }
        break;
      }
      case "adjustment": {
        const totalAdjustment = memberIds.reduce(
          (sum, memberId) => sum + (splitByAdjustmentDetails.value[memberId] ?? 0),
          0
        );
        const baseAmount = floorToUnit((totalAmount - totalAdjustment) / memberIds.length, unit);
        for (const memberId of memberIds) {
          amounts[memberId] = baseAmount + (splitByAdjustmentDetails.value[memberId] ?? 0);
        }
        break;
      }
      case "custom": {
        for (const memberId of memberIds) {
          amounts[memberId] = splitByCustomDetails.value[memberId] ?? 0;
        }
        break;
      }
    }

    distributeRemainder(amounts, memberIds, totalAmount, unit);
    return amounts;
  });

  /** Checks that the amount, included members, final shares, and method-specific inputs are all valid. */
  const isUserInputValid = computed(() => {
    const totalAmount = transaction.value.amount ?? 0;
    const memberIds = sortedIncludedMembersId.value;
    if (totalAmount <= 0 || memberIds.length === 0) return false;

    const splitAmounts = finalSplitAmount.value;
    const allAmountsPositive = memberIds.every((memberId) => (splitAmounts[memberId] ?? 0) > 0);
    if (!allAmountsPositive) return false;

    const totalSplitAmount = memberIds.reduce((sum, memberId) => sum + (splitAmounts[memberId] ?? 0), 0);
    if (Math.abs(totalSplitAmount - totalAmount) >= amountUnit.value) return false;

    switch (splitMethod.value) {
      case "equally":
      case "custom":
        return true;
      case "percentage": {
        const defaultPercentage = 100 / memberIds.length;
        const totalPercentage = memberIds.reduce(
          (sum, memberId) => sum + (splitByPercentageDetails.value[memberId] ?? defaultPercentage),
          0
        );
        return Math.abs(totalPercentage - 100) < PERCENTAGE_TOLERANCE;
      }
      case "shares":
        return memberIds.every((memberId) => {
          const shares = splitBySharesDetails.value[memberId] ?? 1;
          return shares > 0 && Number.isInteger(shares);
        });
      case "adjustment": {
        const totalAdjustment = memberIds.reduce(
          (sum, memberId) => sum + (splitByAdjustmentDetails.value[memberId] ?? 0),
          0
        );
        return totalAmount - totalAdjustment >= amountUnit.value;
      }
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
    const totalAmount = transaction.value.amount;
    const currency = transaction.value.currency ?? "USD";

    if (!transaction.value.name || transaction.value.name.trim() === "") {
      transaction.value.name = `Expense - ${currency} ${totalAmount.toFixed(decimals)}`;
    }

    const api = new TransactionApi(config);

    // Positive balance means the member paid more than their share; negative means they owe money.
    const payerId = paidBy.value;
    const balances: TransactionBalanceInputDto[] = Object.entries(finalSplitAmount.value).map(([userId, share]) => ({
      balance: ((payerId === userId ? totalAmount : 0) - share).toFixed(decimals),
      transactionId: transactionId.value,
      userId,
    }));

    // Include the payer when they covered the expense without taking a share of the split.
    if (!(payerId in finalSplitAmount.value)) {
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
