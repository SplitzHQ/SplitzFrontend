import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { createAppFluent } from "@/libs/fluent";

import BalanceCard, { type BalanceCardProps, type GroupMemberTransferDtoWithPhoto } from "../BalanceCard.vue";

/** Strips Unicode bidi isolation characters that Fluent wraps around interpolated values. */
function stripFormattingMarks(text: string): string {
  return text.replace(/\p{Cf}/gu, "");
}

/** Builds a member transfer fixture. Negative amounts represent money the member owes the user. */
function createMember(name: string, amount: string): GroupMemberTransferDtoWithPhoto {
  return { amount, currency: "USD", name, userId: name };
}

/** Mounts `BalanceCard` with the English Fluent bundle. */
function mountCard(props: BalanceCardProps) {
  return mount(BalanceCard, { global: { plugins: [createAppFluent()] }, props });
}

describe("BalanceCard", () => {
  it("labels the direction of the net balance and formats the total without a sign", () => {
    const wrapper = mountCard({
      currency: "USD",
      memberBalances: [createMember("Mia", "25.00")],
      totalBalance: "-25.00",
    });

    expect(wrapper.text()).toContain("You owe");
    expect(wrapper.get('[data-test="balance-card-total"]').text()).toBe("$25.00");
  });

  it("renders a direction line and unsigned amount for each member", () => {
    const wrapper = mountCard({
      currency: "USD",
      memberBalances: [createMember("Bob", "-51.25"), createMember("Mia", "10.00")],
      totalBalance: "41.25",
    });

    const lines = wrapper.findAll('[data-test="balance-card-direction"]');
    expect(lines.map((line) => stripFormattingMarks(line.text()))).toEqual(["Bob owes you", "You owe Mia"]);
    expect(wrapper.text()).toContain("$51.25");
    expect(wrapper.text()).toContain("$10.00");
  });

  it("emits settleUp when the settle up button is clicked", async () => {
    const wrapper = mountCard({
      currency: "USD",
      memberBalances: [createMember("Bob", "-5.00")],
      totalBalance: "5.00",
    });

    await wrapper.get("button").trigger("click");

    expect(wrapper.emitted("settleUp")).toHaveLength(1);
  });

  it("shows the settled state and hides the settle up button when no balances remain", () => {
    const wrapper = mountCard({ currency: "USD", memberBalances: [], totalBalance: "0" });

    expect(wrapper.text()).toContain("All settled up");
    expect(wrapper.find("button").exists()).toBe(false);
    expect(wrapper.find("ul").exists()).toBe(false);
  });

  it("shows the balance direction instead of settled when totalBalance is non-zero without member transfers", () => {
    const wrapper = mountCard({ currency: "USD", memberBalances: [], totalBalance: "-11.57" });

    expect(wrapper.text()).toContain("You owe");
    expect(wrapper.text()).not.toContain("All settled up");
    expect(wrapper.get('[data-test="balance-card-total"]').text()).toBe("$11.57");
    expect(wrapper.find("button").exists()).toBe(true);
    expect(wrapper.find("ul").exists()).toBe(false);
  });
});
