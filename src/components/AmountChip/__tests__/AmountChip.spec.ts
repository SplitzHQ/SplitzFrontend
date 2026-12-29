import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { formatCurrency } from "@/libs/format-currency";

import AmountChip from "../AmountChip.vue";

describe("AmountChip", () => {
  it("formats the absolute value without a minus sign", () => {
    const chip = mount(AmountChip, { props: { amount: "-25.00", currency: "USD", tone: "owes" } });

    expect(chip.text()).toBe(formatCurrency(25, "USD"));
    expect(chip.text()).not.toContain("-");
  });

  it("renders default slot content instead of formatting the amount prop", () => {
    const chip = mount(AmountChip, {
      props: { amount: 10, currency: "USD", tone: "owed" },
      slots: { default: () => "rolling" },
    });

    expect(chip.text()).toBe("rolling");
  });
});
