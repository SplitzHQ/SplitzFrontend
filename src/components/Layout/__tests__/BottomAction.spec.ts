import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import BottomAction from "../BottomAction.vue";

/** Mounts a bottom action with one button, as each page does. */
function mountAction() {
  return mount(BottomAction, { slots: { default: '<button id="action">Save</button>' } });
}

describe("BottomAction", () => {
  it("exposes the slotted button and hides the decoration from screen readers", () => {
    const wrapper = mountAction();

    expect(wrapper.get("button").text()).toBe("Save");
    expect(wrapper.get("button").element.closest('[aria-hidden="true"]')).toBeNull();
    expect(wrapper.find('[aria-hidden="true"]').exists()).toBe(true);
  });
});
