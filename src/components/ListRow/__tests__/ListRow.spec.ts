import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h } from "vue";

import ListRowContent from "../ListRowContent.vue";

/** Mounts `ListRowContent` inside a wrapper div because its root is a fragment. */
function mountRow(props: { title: string; subtitle?: string }, slots: Record<string, () => unknown> = {}) {
  return mount({ render: () => h("div", [h(ListRowContent, props, slots)]) });
}

describe("ListRowContent", () => {
  it("renders the title and subtitle", () => {
    const wrapper = mountRow({ subtitle: "You paid $50.00", title: "Dinner" });
    const [title, subtitle] = wrapper.findAll("p");

    expect(title.text()).toBe("Dinner");
    expect(subtitle.text()).toBe("You paid $50.00");
  });

  it("omits the subtitle paragraph when subtitle is empty", () => {
    expect(mountRow({ subtitle: "", title: "Create group" }).findAll("p")).toHaveLength(1);
  });

  it("replaces the subtitle prop when the subtitle slot is provided", () => {
    const wrapper = mountRow({ subtitle: "Fallback", title: "Ski trip" }, { subtitle: () => h("p", "Custom line") });

    expect(wrapper.text()).toContain("Custom line");
    expect(wrapper.text()).not.toContain("Fallback");
  });

  it("renders slots in reading order: leading, title, subtitle, trailing", () => {
    const wrapper = mountRow(
      { title: "Ski trip" },
      {
        leading: () => h("span", "start"),
        subtitle: () => h("p", "You owe"),
        trailing: () => h("span", "end"),
      }
    );

    expect(wrapper.text()).toBe("startSki tripYou oweend");
  });
});
