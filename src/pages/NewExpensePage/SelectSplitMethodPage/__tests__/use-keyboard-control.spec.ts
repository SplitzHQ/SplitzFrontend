import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick } from "vue";

import { useTransactionStore } from "@/stores/transaction";

import { useKeyboardControl } from "../use-keyboard-control";

vi.mock("@pinia/colada", () => ({
  useQueryCache: () => ({ invalidateQueries: vi.fn() }),
}));

describe("useKeyboardControl", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("rounds custom split input to the currency's decimal places", async () => {
    const scope = effectScope();
    const store = useTransactionStore();
    store.transaction.currency = "JPY";
    store.splitMethod = "custom";

    const control = scope.run(() => useKeyboardControl())!;
    control.setFocusedInputUserId("u1");
    control.keyboardValue.value = "123.6";
    await nextTick();

    expect(store.splitByCustomDetails.u1).toBe(124);
    control.setFocusedInputUserId(null);
    scope.stop();
  });

  it("allows negative adjustments and rounds to two decimals for USD", async () => {
    const scope = effectScope();
    const store = useTransactionStore();
    store.transaction.currency = "USD";
    store.splitMethod = "adjustment";

    const control = scope.run(() => useKeyboardControl())!;
    control.setFocusedInputUserId("u1");
    control.keyboardValue.value = "-5.556";
    await nextTick();

    expect(store.splitByAdjustmentDetails.u1).toBe(-5.56);
    control.setFocusedInputUserId(null);
    scope.stop();
  });

  it("rounds shares to whole numbers and clamps negative shares to undefined", async () => {
    const scope = effectScope();
    const store = useTransactionStore();
    store.splitMethod = "shares";

    const control = scope.run(() => useKeyboardControl())!;
    control.setFocusedInputUserId("u1");
    control.keyboardValue.value = "2.6";
    await nextTick();
    expect(store.splitBySharesDetails.u1).toBe(3);

    control.keyboardValue.value = "-4";
    await nextTick();
    expect(store.splitBySharesDetails.u1).toBeUndefined();

    control.setFocusedInputUserId(null);
    scope.stop();
  });

  it("rounds percentages to two decimal places and loads saved values as strings", async () => {
    const scope = effectScope();
    const store = useTransactionStore();
    store.splitMethod = "percentage";
    store.splitByPercentageDetails.u2 = 25.5;

    const control = scope.run(() => useKeyboardControl())!;
    control.setFocusedInputUserId("u2");
    expect(control.keyboardValue.value).toBe("25.5");

    control.keyboardValue.value = "33.3333333";
    await nextTick();
    expect(store.splitByPercentageDetails.u2).toBe(33.33);

    control.setFocusedInputUserId(null);
    scope.stop();
  });
});
