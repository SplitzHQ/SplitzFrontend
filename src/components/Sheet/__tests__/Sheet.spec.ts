import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref } from "vue";

const lockPageScroll = vi.hoisted(() => vi.fn(() => vi.fn<() => void>()));
import Sheet from "@/components/Sheet/Sheet.vue";

vi.mock("fluent-vue", () => ({ useFluent: () => ({ $t: (id: string) => id }) }));
vi.mock("@/components/Sheet/sheet-scroll-lock", () => ({ lockPageScroll }));

/** The height of the panel in the tests. jsdom has no layout, so every height is 0 without this value. */
const SHEET_HEIGHT = 400;

let wrapper: VueWrapper | undefined;

/** Mounts one sheet behind a button that opens it. The content has a field and a button. */
function mountSheet(props: Record<string, unknown> = {}, startOpen = false) {
  const open = ref(startOpen);
  wrapper = mount(
    defineComponent({
      components: { Sheet },
      setup: () => ({ open, props }),
      template: `
        <button type="button" data-test="opener" @click="open = true">Open</button>
        <Sheet v-model="open" aria-label="Add friend" v-bind="props">
          <p data-test="text">Text</p>
          <input data-test="field" />
          <button type="button" data-test="action">Save</button>
        </Sheet>
      `,
    }),
    { attachTo: document.body }
  );
  return { open, wrapper };
}

/** Mounts two sheets that can be open at the same time. */
function mountTwoSheets() {
  const first = ref(true);
  const second = ref(true);
  wrapper = mount(
    defineComponent({
      components: { Sheet },
      setup: () => ({ first, second }),
      template: `
        <Sheet v-model="first" aria-label="First"><p>First</p></Sheet>
        <Sheet v-model="second" aria-label="Second"><p>Second</p></Sheet>
      `,
    }),
    { attachTo: document.body }
  );
  return { first, second };
}

/** Returns the panel, or null when no sheet is open. */
function panel() {
  return document.querySelector<HTMLElement>('[role="dialog"]');
}

/** Returns one element of the content by its test name. */
function part(name: string) {
  return document.querySelector<HTMLElement>(`[data-test="${name}"]`)!;
}

/** Presses the mouse on an element, moves it down by a distance, and optionally lets it go. */
async function mouseDrag(element: Element, distance: number, release = true) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0, clientY: 100 }));
  await flushPromises();
  document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientY: 100 + distance }));
  await flushPromises();
  if (release) {
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await flushPromises();
  }
}

/** Returns the part of the handle that takes a press. */
function handle() {
  return panel()!.querySelector("[data-sheet-handle]")!;
}

/** Sends a touch event with one finger at a vertical position. */
function touch(target: EventTarget, type: string, clientY: number) {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, "touches", { value: type === "touchend" ? [] : [{ clientY }] });
  target.dispatchEvent(event);
}

beforeEach(() => {
  lockPageScroll.mockReset();
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(SHEET_HEIGHT);
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Sheet", () => {
  describe("dialog", () => {
    it("is a modal dialog with a name and no missing parts", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      mountSheet({}, true);
      await flushPromises();

      const dialog = panel()!;
      expect(dialog.getAttribute("aria-modal")).toBe("true");
      expect(dialog.getAttribute("aria-label")).toBe("Add friend");
      expect(dialog.hasAttribute("aria-labelledby")).toBe(false);
      expect(dialog.hasAttribute("aria-describedby")).toBe(false);
      expect(warn).not.toHaveBeenCalled();
    });

    it("updates aria-label on the dialog when the prop changes", async () => {
      wrapper = mount(Sheet, {
        attachTo: document.body,
        props: { "aria-label": "Add friend", modelValue: true },
      });
      await flushPromises();

      await wrapper.setProps({ "aria-label": "Invite friend" });
      expect(panel()!.getAttribute("aria-label")).toBe("Invite friend");
      expect(panel()!.hasAttribute("aria-labelledby")).toBe(false);
    });

    it("draws the title as a heading and gets its name from it", async () => {
      wrapper = mount(Sheet, {
        attachTo: document.body,
        props: { modelValue: true, title: "Add friend" },
        slots: { default: '<p data-test="text">Text</p>' },
      });
      await flushPromises();

      const dialog = panel()!;
      const heading = dialog.querySelector("h2");
      expect(heading?.textContent?.trim()).toBe("Add friend");
      expect(heading?.hidden).toBe(false);
      expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)).toBe(heading);
      expect(dialog.hasAttribute("aria-label")).toBe(false);
    });

    it("describes the panel with the line under the title", async () => {
      wrapper = mount(Sheet, {
        attachTo: document.body,
        props: { description: "Everyone loses this expense.", modelValue: true, title: "Delete this expense?" },
      });
      await flushPromises();

      const dialog = panel()!;
      const line = document.getElementById(dialog.getAttribute("aria-describedby")!);
      expect(line?.textContent?.trim()).toBe("Everyone loses this expense.");
    });

    it("keeps the compatibility title hidden when aria-label names the sheet", async () => {
      mountSheet({}, true);
      await flushPromises();

      expect(panel()!.querySelector("h2")?.hidden).toBe(true);
    });

    it("renders both the content and the action inside the dialog", async () => {
      wrapper = mount(Sheet, {
        attachTo: document.body,
        props: { "aria-label": "Add friend", modelValue: true },
        slots: {
          actions: '<button type="button" data-test="save">Save</button>',
          default: '<p data-test="text">Text</p>',
        },
      });
      await flushPromises();

      expect(panel()!.contains(part("text"))).toBe(true);
      expect(panel()!.contains(part("save"))).toBe(true);
    });

    it("moves focus to the panel and not to a field, so a phone does not open the keyboard", async () => {
      const { wrapper } = mountSheet();
      wrapper.get<HTMLButtonElement>('[data-test="opener"]').element.focus();
      await wrapper.get('[data-test="opener"]').trigger("click");
      await flushPromises();

      expect(document.activeElement).toBe(panel());
    });

    it("returns focus to the element that opened it", async () => {
      const { open, wrapper } = mountSheet();
      const opener = wrapper.get<HTMLButtonElement>('[data-test="opener"]').element;
      opener.focus();
      await wrapper.get('[data-test="opener"]').trigger("click");
      await flushPromises();

      open.value = false;
      await flushPromises();

      expect(document.activeElement).toBe(opener);
    });

    it("keeps Tab inside the panel", async () => {
      mountSheet({ showCloseButton: true }, true);
      await flushPromises();
      part("action").focus();

      part("action").dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Tab" }));
      await flushPromises();

      expect(document.activeElement).toBe(panel()!.querySelector("button[data-sheet-close]"));
    });
  });

  describe("close", () => {
    it("closes on Escape", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
      await flushPromises();

      expect(open.value).toBe(false);
    });

    it("closes only the top sheet on Escape", async () => {
      const { first, second } = mountTwoSheets();
      await flushPromises();

      document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
      await flushPromises();

      expect(second.value).toBe(false);
      expect(first.value).toBe(true);
    });

    it("closes on a tap on the backdrop and not on a tap in the panel", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      part("text").click();
      await flushPromises();
      expect(open.value).toBe(true);

      panel()!.parentElement!.click();
      await flushPromises();
      expect(open.value).toBe(false);
    });

    it("stays open after a tap outside the backdrop, for example on a toast", async () => {
      const { open } = mountSheet({}, true);
      const toast = document.createElement("button");
      document.body.append(toast);
      await flushPromises();

      toast.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      toast.click();
      await flushPromises();

      expect(open.value).toBe(true);
    });

    it("has a close button with a translated name, and it does not submit a form", async () => {
      const { open } = mountSheet({ showCloseButton: true }, true);
      await flushPromises();

      const close = panel()!.querySelector<HTMLButtonElement>("button[data-sheet-close]")!;
      expect(close.type).toBe("button");
      expect(close.textContent?.trim()).toBe("header-close");

      close.click();
      await flushPromises();
      expect(open.value).toBe(false);
    });

    it("hides the handle from a screen reader, because it can only drag", async () => {
      mountSheet({}, true);
      await flushPromises();

      expect(panel()!.querySelectorAll("button:not([data-test])")).toHaveLength(0);
      expect(panel()!.querySelector("[aria-hidden='true'][data-sheet-handle]")).not.toBeNull();
    });
  });

  describe("sheet over a sheet", () => {
    it("allows Escape to close a new sheet after a stack unmounts", async () => {
      mountTwoSheets();
      await flushPromises();
      wrapper?.unmount();
      wrapper = undefined;
      const { open } = mountSheet({}, true);
      await flushPromises();

      document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
      await flushPromises();

      expect(open.value).toBe(false);
    });
  });

  describe("page scroll lock", () => {
    it("locks a sheet that mounts open", async () => {
      mountSheet({}, true);
      await flushPromises();

      expect(lockPageScroll).toHaveBeenCalledOnce();
    });

    it("unlocks when the sheet closes", async () => {
      const release = vi.fn<() => void>();
      lockPageScroll.mockReturnValueOnce(release);
      const { open } = mountSheet({}, true);
      await flushPromises();
      expect(release).not.toHaveBeenCalled();

      open.value = false;
      await flushPromises();

      expect(release).toHaveBeenCalledOnce();
    });

    it("unlocks when an open sheet unmounts", async () => {
      const release = vi.fn<() => void>();
      lockPageScroll.mockReturnValueOnce(release);
      const { wrapper } = mountSheet({}, true);
      await flushPromises();

      wrapper.unmount();

      expect(release).toHaveBeenCalledOnce();
    });

    it("releases only the lock of the sheet that closes", async () => {
      const releaseFirst = vi.fn<() => void>();
      const releaseSecond = vi.fn<() => void>();
      lockPageScroll.mockReturnValueOnce(releaseFirst).mockReturnValueOnce(releaseSecond);
      const { first, second } = mountTwoSheets();
      await flushPromises();
      expect(lockPageScroll).toHaveBeenCalledTimes(2);

      second.value = false;
      await flushPromises();
      expect(releaseSecond).toHaveBeenCalledOnce();
      expect(releaseFirst).not.toHaveBeenCalled();

      first.value = false;
      await flushPromises();
      expect(releaseFirst).toHaveBeenCalledOnce();
    });
  });

  describe("drag", () => {
    it("closes after a drag past 30% of the height", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(part("text"), SHEET_HEIGHT * 0.3 + 1);

      expect(open.value).toBe(false);
    });

    it("stays open after a drag that does not pass 30% of the height", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(part("text"), SHEET_HEIGHT * 0.3);

      expect(open.value).toBe(true);
    });

    it("does not start a mouse drag on a field or a button", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(part("field"), SHEET_HEIGHT);
      expect(open.value).toBe(true);

      await mouseDrag(part("action"), SHEET_HEIGHT);
      expect(open.value).toBe(true);
    });

    it("does not start a drag when the option is off", async () => {
      const { open } = mountSheet({ dismissOnDrag: false }, true);
      await flushPromises();

      await mouseDrag(part("text"), SHEET_HEIGHT);

      expect(open.value).toBe(true);
    });

    it("lets a finger drag dismiss the sheet from a button", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      touch(part("action"), "touchstart", 100);
      await flushPromises();
      touch(document, "touchmove", 100 + SHEET_HEIGHT);
      await flushPromises();

      touch(document, "touchend", 0);
      await flushPromises();
      expect(open.value).toBe(false);
    });

    it("does not start a finger drag on a field", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      touch(part("field"), "touchstart", 100);
      await flushPromises();
      touch(document, "touchmove", 100 + SHEET_HEIGHT);
      await flushPromises();
      touch(document, "touchend", 0);
      await flushPromises();

      expect(open.value).toBe(true);
    });

    it("stays open when the browser cancels the touch instead of releasing it", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      touch(part("text"), "touchstart", 100);
      await flushPromises();
      touch(document, "touchmove", 100 + SHEET_HEIGHT);
      await flushPromises();
      touch(document, "touchcancel", 0);
      await flushPromises();
      touch(document, "touchend", 0);
      await flushPromises();

      expect(open.value).toBe(true);
    });

    it("ends the drag when the press moves above its start", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(part("text"), -10, false);
      document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientY: 100 + SHEET_HEIGHT }));
      await flushPromises();
      document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      await flushPromises();

      expect(open.value).toBe(true);
    });
  });

  describe("drag of the handle", () => {
    it("does not dismiss on a tap", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(handle(), 0);
      expect(open.value).toBe(true);
    });

    it("closes after a drag past 30% of the opening height", async () => {
      const { open } = mountSheet({}, true);
      await flushPromises();

      await mouseDrag(handle(), SHEET_HEIGHT * 0.3 + 1);

      expect(open.value).toBe(false);
    });

    it("does not close when drag dismissal is off", async () => {
      const { open } = mountSheet({ dismissOnDrag: false }, true);
      await flushPromises();

      await mouseDrag(handle(), SHEET_HEIGHT);
      expect(open.value).toBe(true);
    });

    it("omits the handle when it is turned off", async () => {
      mountSheet({ showHandle: false }, true);
      await flushPromises();

      expect(panel()!.querySelector("[data-sheet-handle]")).toBeNull();
    });
  });
});
