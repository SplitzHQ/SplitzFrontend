import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import SelectableRow, { type SelectableRowProps } from "../SelectableRow.vue";

/** Mounts `SelectableRow` with sample label content in its default slot. */
function mountRow(props: SelectableRowProps) {
  return mount(SelectableRow, { props, slots: { default: "<span>Alex</span>" } });
}

describe("SelectableRow", () => {
  it("exposes selected state to screen readers and hides the check mark", () => {
    const button = mountRow({ selected: true }).get("button");

    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-pressed")).toBe("true");
    expect(button.text()).toBe("Alex");
    expect(button.element.querySelector("[aria-hidden='true'] svg")).not.toBeNull();
  });

  it("sets aria-pressed to false when unselected", () => {
    expect(mountRow({ selected: false }).get("button").attributes("aria-pressed")).toBe("false");
  });

  it("emits toggle when clicked", async () => {
    const wrapper = mountRow({ selected: false });

    await wrapper.get("button").trigger("click");

    expect(wrapper.emitted("toggle")).toEqual([[]]);
  });

  it("blocks toggle and sets disabled when disabled", async () => {
    const wrapper = mountRow({ disabled: true, selected: false });

    await wrapper.get("button").trigger("click");

    expect(wrapper.get("button").attributes("disabled")).toBeDefined();
    expect(wrapper.emitted("toggle")).toBeUndefined();
  });
});
