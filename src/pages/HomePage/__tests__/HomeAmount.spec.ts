import NumberFlow from "@number-flow/vue";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import HomeAmount from "@/pages/HomePage/groups/HomeAmount.vue";

describe("HomeAmount", () => {
  it("formats the absolute value in the target currency", () => {
    const wrapper = mount(HomeAmount, { props: { amount: -42.5, currency: "USD" } });

    const flow = wrapper.getComponent(NumberFlow);

    expect(flow.props("value")).toBe(42.5);
    expect(flow.props("format")).toEqual({ currency: "USD", style: "currency" });
  });

  it("falls back to plain text when Intl rejects the currency code", () => {
    const wrapper = mount(HomeAmount, { props: { amount: -42.5, currency: "not a code" } });

    expect(wrapper.findComponent(NumberFlow).exists()).toBe(false);
    expect(wrapper.text()).toBe("42.50 not a code");
  });
});
