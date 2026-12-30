import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h } from "vue";

import ListRowContent from "../ListRowContent.vue";

/** Mounts `ListRowContent` inside a wrapper div because its root is a fragment. */
function mountRow(slots: Record<string, () => unknown>) {
  return mount({ render: () => h("div", [h(ListRowContent, null, slots)]) });
}

describe("ListRowContent", () => {
  it("renders a title without a supporting line", () => {
    const wrapper = mountRow({ title: () => "Create group" });
    expect(wrapper.text()).toBe("Create group");
  });

  it("renders slots in reading order: leading, title, subtitle, trailing", () => {
    const wrapper = mountRow({
      leading: () => h("span", "start"),
      subtitle: () => h("p", "You owe"),
      title: () => h("span", "Ski trip"),
      trailing: () => h("span", "end"),
    });

    expect(wrapper.text()).toBe("startSki tripYou oweend");
  });
});
