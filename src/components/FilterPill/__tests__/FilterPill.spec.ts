import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import FilterPill from "@/components/FilterPill/FilterPill.vue";

describe("FilterPill", () => {
  it("renders a button with slot content and hides the caret by default", () => {
    const wrapper = mount(FilterPill, { slots: { default: "Recent activity" } });

    expect(wrapper.get("button").attributes("type")).toBe("button");
    expect(wrapper.text()).toBe("Recent activity");
    expect(wrapper.find("svg").exists()).toBe(false);
  });

  it("renders a decorative caret icon when caret is enabled", () => {
    const wrapper = mount(FilterPill, {
      props: { caret: true },
      slots: { default: "You owe" },
    });

    expect(wrapper.get("svg").attributes("aria-hidden")).toBe("true");
  });

  it("forwards accessibility attributes to the button element", () => {
    const wrapper = mount(FilterPill, {
      attrs: { "aria-checked": "true", role: "radio" },
      props: { selected: true, size: "md" },
      slots: { default: "Not settled" },
    });

    const button = wrapper.get("button");
    expect(button.attributes("role")).toBe("radio");
    expect(button.attributes("aria-checked")).toBe("true");
  });
});
