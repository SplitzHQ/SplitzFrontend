import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";

import ReloadPrompt from "../ReloadPrompt.vue";

interface ReloadToastOptions {
  action: { label: string; onClick: () => void };
  closeButton: boolean;
  duration: number;
  onDismiss: () => void;
  position: string;
}

const mocks = vi.hoisted(() => ({
  options: undefined as undefined | { onRegistered: (r?: { update: () => void }) => void },
  toast: { info: vi.fn(), success: vi.fn() },
  updateServiceWorker: vi.fn(),
}));

/** Builds a fake service worker registration with one active worker. */
function createRegistration(scriptURL: string) {
  return { active: { scriptURL }, installing: null, unregister: vi.fn(() => Promise.resolve(true)), waiting: null };
}

/** Returns the message and options passed to the given `toast.info` call. */
function getInfoToastCall(index = 0): [string, ReloadToastOptions] {
  return mocks.toast.info.mock.calls[index] as [string, ReloadToastOptions];
}

const needRefresh = ref(false);
const offlineReady = ref(false);

vi.mock("fluent-vue", () => ({ useFluent: () => ({ $t: (key: string) => key }) }));
vi.mock("vue-sonner", () => ({ toast: mocks.toast }));
vi.mock("virtual:pwa-register/vue", () => ({
  useRegisterSW: (options: typeof mocks.options) => {
    mocks.options = options;
    return { needRefresh, offlineReady, updateServiceWorker: mocks.updateServiceWorker };
  },
}));

// Each mounted instance watches the shared `needRefresh` ref, so unmount between tests.
enableAutoUnmount(afterEach);

describe("ReloadPrompt", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    sessionStorage.clear();
    needRefresh.value = false;
    offlineReady.value = false;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders no element", () => {
    expect(mount(ReloadPrompt).find("*").exists()).toBe(false);
  });

  it("shows a translated bottom-center toast with an update action for a new version", async () => {
    mount(ReloadPrompt);

    needRefresh.value = true;
    await nextTick();

    const [message, options] = getInfoToastCall();
    expect(message).toBe("reload-prompt-new-version");
    expect(options.duration).toBe(Infinity);
    expect(options.closeButton).toBe(true);
    expect(options.position).toBe("bottom-center");
    expect(options.action.label).toBe("reload-prompt-update");

    options.action.onClick();
    expect(mocks.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it("does not show the toast again in the same session after the user closes it", async () => {
    const wrapper = mount(ReloadPrompt);

    needRefresh.value = true;
    await nextTick();
    const [, options] = getInfoToastCall();
    options.onDismiss();

    // The waiting worker sets `needRefresh` again on hourly checks.
    needRefresh.value = false;
    await nextTick();
    needRefresh.value = true;
    await nextTick();

    // A page reload in the same session mounts ReloadPrompt again.
    wrapper.unmount();
    needRefresh.value = false;
    mount(ReloadPrompt);
    needRefresh.value = true;
    await nextTick();

    expect(mocks.toast.info).toHaveBeenCalledTimes(1);
  });

  it("shows the toast again in a new session", async () => {
    const wrapper = mount(ReloadPrompt);

    needRefresh.value = true;
    await nextTick();
    getInfoToastCall()[1].onDismiss();

    wrapper.unmount();
    sessionStorage.clear();
    needRefresh.value = false;
    mount(ReloadPrompt);
    needRefresh.value = true;
    await nextTick();

    expect(mocks.toast.info).toHaveBeenCalledTimes(2);
  });

  it("shows no toast when the app can work offline", async () => {
    mount(ReloadPrompt);

    offlineReady.value = true;
    await nextTick();

    expect(mocks.toast.success).not.toHaveBeenCalled();
  });

  it("removes the service worker of an old dev server and keeps other workers", async () => {
    const devWorker = createRegistration("http://localhost:5173/dev-sw.js?dev-sw");
    const otherWorker = createRegistration("http://localhost:5173/sw.js");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { getRegistrations: () => Promise.resolve([devWorker, otherWorker]) },
    });

    try {
      mount(ReloadPrompt);
      await vi.waitFor(() => expect(devWorker.unregister).toHaveBeenCalledTimes(1));
      expect(otherWorker.unregister).not.toHaveBeenCalled();
    } finally {
      Reflect.deleteProperty(navigator, "serviceWorker");
    }
  });

  it("checks for a new version each hour and stops after unmount", () => {
    const wrapper = mount(ReloadPrompt);
    const update = vi.fn();
    mocks.options?.onRegistered({ update });

    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(update).toHaveBeenCalledTimes(1);

    wrapper.unmount();
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(update).toHaveBeenCalledTimes(1);
  });
});
