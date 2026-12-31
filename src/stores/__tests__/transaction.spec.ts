import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AddTransactionRequest, ReceiptDto, TransactionDto } from "@/backend";

import { useTransactionStore } from "../transaction";

const transactionApiMock = vi.hoisted(() => ({
  addTransaction: vi.fn<(request: AddTransactionRequest) => Promise<TransactionDto>>(),
}));

vi.mock("@/backend", () => ({
  TransactionApi: class {
    addTransaction = transactionApiMock.addTransaction;
  },
}));

vi.mock("@/backend/config", () => ({ default: {} }));

vi.mock("@pinia/colada", () => ({
  useQueryCache: () => ({ invalidateQueries: vi.fn() }),
}));

vi.mock("@/libs/asset-url", () => ({
  resolveAssetUrl: (url: string) => `https://assets.example.test/${url}`,
}));

const recognition: ReceiptDto = {
  amount: "12.50",
  category: "dining_out",
  createTime: new Date("2026-03-14T18:40:00.000Z"),
  currency: "EUR",
  images: ["receipts/u1/r1/1.webp", "receipts/u1/r1/2.webp"],
  location: "Mint St",
  model: "vision-1",
  name: "Blue Bottle",
  receiptId: "00000000-0000-0000-0000-00000000000a",
  status: "Succeeded",
  transactionTime: new Date("2026-03-14T18:30:00.000Z"),
  usedCustomProvider: true,
};

describe("useTransactionStore receipt recognition", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("prefills the draft from a recognized receipt", () => {
    const store = useTransactionStore();
    store.transaction = { amount: 0, currency: "USD", name: "Typed name", userId: "u1" };

    store.applyReceiptRecognition(recognition);

    expect(store.receiptId).toBe(recognition.receiptId);
    expect(store.transaction.amount).toBe(12.5);
    expect(store.transaction.currency).toBe("EUR");
    expect(store.transaction.name).toBe("Blue Bottle");
    expect(store.transaction.icon).toBe("dining_out");
    expect(store.transaction.transactionTime).toEqual(recognition.transactionTime);
    expect(store.transaction.geoCoordinate).toBe("Mint St");
    expect(store.previewPhotoBase64).toBe("https://assets.example.test/receipts/u1/r1/1.webp");
  });

  it("keeps typed values when the model left a field empty or invalid", () => {
    const store = useTransactionStore();
    store.transaction = { amount: 42, currency: "USD", icon: "fuel", name: "Typed name", userId: "u1" };

    store.applyReceiptRecognition({
      ...recognition,
      amount: "0",
      category: "not_a_category",
      currency: null,
      images: [],
      location: null,
      name: null,
      transactionTime: null,
    });

    expect(store.transaction.amount).toBe(42);
    expect(store.transaction.currency).toBe("USD");
    expect(store.transaction.name).toBe("Typed name");
    expect(store.transaction.icon).toBe("uncategorized");
    expect(store.transaction.transactionTime).toBeUndefined();
    expect(store.previewPhotoBase64).toBeUndefined();
  });

  it("sends the recognition id and the receipt date with the saved expense", async () => {
    const store = useTransactionStore();
    store.transaction = { amount: 0, currency: "USD", groupId: "g1", userId: "u1" };
    store.members = [{ id: "u1", userName: "Me" }];
    store.paidBy = "u1";
    store.addToIncludedMembers("u1");
    transactionApiMock.addTransaction.mockImplementation(({ transactionInputDto }) =>
      Promise.resolve({ ...transactionInputDto!, balances: [], transactionId: "t1" })
    );

    store.applyReceiptRecognition(recognition);
    await store.saveTransaction();

    expect(transactionApiMock.addTransaction).toHaveBeenCalledTimes(1);
    const transactionInputDto = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!;
    expect(transactionInputDto.receiptId).toBe(recognition.receiptId);
    expect(transactionInputDto.transactionTime).toEqual(recognition.transactionTime);
    expect(transactionInputDto.amount).toBe("12.50");
    expect(transactionInputDto.currency).toBe("EUR");
    expect(transactionInputDto.icon).toBe("dining_out");

    store.resetTransactionStore();
    expect(store.receiptId).toBeUndefined();
    expect(store.previewPhotoBase64).toBeUndefined();
  });

  it("includes the payer's full credit balance when the payer is not in the split", async () => {
    const store = useTransactionStore();
    store.transaction = { amount: 173, currency: "USD", groupId: "g1", name: "Dinner", userId: "u2" };
    store.members = [
      { id: "u1", userName: "Alice" },
      { id: "u2", userName: "Bob" },
      { id: "u3", userName: "Cara" },
    ];
    store.paidBy = "u2";
    store.addToIncludedMembers("u1");
    store.addToIncludedMembers("u3");
    transactionApiMock.addTransaction.mockImplementation(({ transactionInputDto }) =>
      Promise.resolve({ ...transactionInputDto!, balances: [], transactionId: "t2" })
    );

    await store.saveTransaction();

    const balances = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!.balances ?? [];
    expect(balances).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ balance: "-86.50", userId: "u1" }),
        expect.objectContaining({ balance: "-86.50", userId: "u3" }),
        expect.objectContaining({ balance: "173.00", userId: "u2" }),
      ])
    );
    const sum = balances.reduce((total, entry) => total + Number(entry.balance), 0);
    expect(sum).toBeCloseTo(0, 6);
  });
});

/** Creates a draft split equally among three members with the first member paying. */
function splitAmongThree(amount: number, currency: string) {
  const store = useTransactionStore();
  store.transaction = { amount, currency, groupId: "g1", userId: "u1" };
  store.members = [
    { id: "u1", userName: "A" },
    { id: "u2", userName: "B" },
    { id: "u3", userName: "C" },
  ];
  store.paidBy = "u1";
  for (const id of ["u1", "u2", "u3"]) store.addToIncludedMembers(id);
  return store;
}

describe("useTransactionStore currency decimal places", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    transactionApiMock.addTransaction.mockImplementation(({ transactionInputDto }) =>
      Promise.resolve({ ...transactionInputDto!, balances: [], transactionId: "t1" })
    );
  });

  it("rejects empty custom shares instead of splitting the expense equally", () => {
    const store = splitAmongThree(10, "USD");
    store.splitMethod = "custom";

    expect(store.isUserInputValid).toBe(false);
  });

  it.each([
    { currency: "USD", first: 8, second: 4, total: 10, valid: false },
    { currency: "USD", first: 4, second: 5.99, total: 10, valid: false },
    { currency: "USD", first: 4, second: 6.01, total: 10, valid: false },
    { currency: "USD", first: 0.1, second: 0.2, total: 0.3, valid: true },
    { currency: "KWD", first: 0.4, second: 0.599, total: 1, valid: false },
  ])(
    "preserves custom shares of $first and $second for $currency $total",
    ({ currency, total, first, second, valid }) => {
      const store = splitAmongThree(total, currency);
      store.removeFromIncludedMembers("u3");
      store.splitMethod = "custom";
      store.splitByCustomDetails = { u1: first, u2: second };

      expect(store.finalSplitAmount).toEqual({ u1: first, u2: second });
      expect(store.isUserInputValid).toBe(valid);
    }
  );

  it("keeps exact percentage shares when saving balances", async () => {
    const store = splitAmongThree(1, "USD");
    store.splitMethod = "percentage";
    store.splitByPercentageDetails = { u1: 21, u2: 29, u3: 50 };

    await store.saveTransaction();

    const input = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!;
    expect(input.balances?.map((entry) => entry.balance)).toEqual(["0.79", "-0.29", "-0.50"]);
  });

  it("does not move a cent between members when the weights divide exactly", () => {
    const store = splitAmongThree(1, "USD");
    store.splitMethod = "shares";
    store.splitBySharesDetails = { u1: 21, u2: 29, u3: 50 };

    expect(store.finalSplitAmount).toEqual({ u1: 0.21, u2: 0.29, u3: 0.5 });
    expect(store.isUserInputValid).toBe(true);
  });

  it("accepts adjustments that leave exactly one cent to distribute", () => {
    const store = splitAmongThree(0.3, "USD");
    store.splitMethod = "adjustment";
    store.splitByAdjustmentDetails = { u1: 0.1, u2: 0.1, u3: 0.09 };

    expect(store.finalSplitAmount).toEqual({ u1: 0.11, u2: 0.1, u3: 0.09 });
    expect(store.isUserInputValid).toBe(true);
  });

  it("rejects custom shares that would lose precision on save", () => {
    const store = splitAmongThree(1, "USD");
    store.splitMethod = "custom";
    store.splitByCustomDetails = { u1: 0.125, u2: 0.125, u3: 0.75 };

    expect(store.isUserInputValid).toBe(false);
  });

  it("splits a JPY amount in whole yen", () => {
    const store = splitAmongThree(1000, "JPY");

    expect(store.amountDecimals).toBe(0);
    expect(store.finalSplitAmount).toEqual({ u1: 334, u2: 333, u3: 333 });
    expect(store.isUserInputValid).toBe(true);
  });

  it("splits a USD amount in cents", () => {
    const store = splitAmongThree(10, "USD");

    expect(store.amountDecimals).toBe(2);
    expect(Object.values(store.finalSplitAmount).map((value) => value.toFixed(2))).toEqual(["3.34", "3.33", "3.33"]);
  });

  it("splits a KWD amount in thousandths including a 0.001 remainder", () => {
    const store = splitAmongThree(1, "KWD");

    expect(store.amountDecimals).toBe(3);
    expect(Object.values(store.finalSplitAmount).map((value) => value.toFixed(3))).toEqual(["0.334", "0.333", "0.333"]);
    expect(store.isUserInputValid).toBe(true);
  });

  it("saves a JPY expense with no decimal places", async () => {
    const store = splitAmongThree(1000, "JPY");

    await store.saveTransaction();

    const input = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!;
    expect(input.amount).toBe("1000");
    expect(input.name).toBe("Expense - JPY 1000");
    expect(input.balances?.map((entry) => entry.balance)).toEqual(["666", "-333", "-333"]);
  });

  it("formats a non-split payer credit using the currency decimal places", async () => {
    const store = useTransactionStore();
    store.transaction = { amount: 1000, currency: "JPY", groupId: "g1", name: "Ramen", userId: "u2" };
    store.members = [
      { id: "u1", userName: "Alice" },
      { id: "u2", userName: "Bob" },
      { id: "u3", userName: "Cara" },
    ];
    store.paidBy = "u2";
    store.addToIncludedMembers("u1");
    store.addToIncludedMembers("u3");

    await store.saveTransaction();

    const balances = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!.balances ?? [];
    expect(balances).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ balance: "-500", userId: "u1" }),
        expect.objectContaining({ balance: "-500", userId: "u3" }),
        expect.objectContaining({ balance: "1000", userId: "u2" }),
      ])
    );
  });

  it("saves a KWD expense with three decimal places", async () => {
    const store = splitAmongThree(1.5, "KWD");

    await store.saveTransaction();

    const input = transactionApiMock.addTransaction.mock.calls[0][0].transactionInputDto!;
    expect(input.amount).toBe("1.500");
    expect(input.balances?.map((entry) => entry.balance)).toEqual(["1.000", "-0.500", "-0.500"]);
  });
});
