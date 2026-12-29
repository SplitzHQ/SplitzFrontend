import { PiniaColada, useQueryCache } from "@pinia/colada";
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { GroupApi, type GroupBalanceDto, type GroupDto } from "@/backend";
import { activeHomeFilter } from "@/pages/HomePage/filters";
import HomePage from "@/pages/HomePage/HomePage.vue";
import { useRouterHistoryStore } from "@/stores/routing-history";
import { useUserStore } from "@/stores/user";

const getGroups = vi.spyOn(GroupApi.prototype, "getGroups");

beforeEach(() => {
  localStorage.clear();
  activeHomeFilter.value = "all";
  getGroups.mockReset().mockResolvedValue([makeGroup("Paris trip")]);
});
enableAutoUnmount(afterEach);

const NEW_USER_TITLE = "home-empty-state-title";
const NO_RESULTS_CLEAR = '[data-testid="home-no-results-clear"]';
const LOAD_ERROR = '[data-testid="home-load-error"]';
const SKELETON = '[data-testid="home-groups-skeleton"]';
const FILTER_BUTTON = '[data-testid="home-filter"]';
const FILTER_PILLS = '[data-testid="home-filter-pills"]';
const TOTAL_BALANCE = '[data-testid="home-total-balance"]';

vi.mock("fluent-vue", () => ({
  useFluent: () => ({
    $t: (key: string, args?: { count?: number; keyword?: string }) => {
      if (args?.keyword) return `${key} ${args.keyword}`;
      if (args?.count !== undefined) return `${key} ${args.count}`;
      return key;
    },
  }),
}));

vi.mock(import("vue-router"), async (importOriginal) => ({
  ...(await importOriginal()),
  useRouter: () => ({ push: vi.fn() }) as never,
}));

vi.mock("@/libs/status-bar-color", () => ({
  useStatusBarDim: vi.fn(),
  useStatusBarTopColor: vi.fn(),
}));

/** Builds a minimal `GroupDto` fixture for `HomePage` tests. */
function makeGroup(name: string, hoursAgo = 0): GroupDto {
  return {
    balances: [],
    groupId: name,
    lastActivityTime: new Date(Date.UTC(2026, 0, 1) - hoursAgo * 3_600_000),
    members: [],
    membersIdHash: "",
    name,
    photo: null,
    transactionCount: 1,
  };
}

/** Builds a `GroupBalanceDto` entry belonging to user `"me"`. */
const myBalance = (groupId: string, balance: string, currency: string): GroupBalanceDto => ({
  balance,
  currency,
  groupId,
  user: { id: "me", userName: "Me" },
});

/** Extracts rendered group names in list order. */
function rowNames(wrapper: ReturnType<typeof mountPage>, names: string[]) {
  return wrapper
    .findAll("li")
    .map((row) => names.find((name) => row.text().includes(name)))
    .filter(Boolean);
}

/** Mounts `HomePage` with header network widgets stubbed out. */
function mountPage(pinia = createPinia()) {
  return mount(HomePage, {
    global: {
      plugins: [pinia, PiniaColada],
      stubs: {
        AvatarMenu: true,
        BrandTapWordmark: true,
        Layout: { template: "<div><slot name='header' /><slot /></div>" },
        NotificationBell: true,
        RouterLink: RouterLinkStub,
      },
    },
  });
}

describe("HomePage rows", () => {
  it("updates the total balance directly from group refetches without re-fetching user info", async () => {
    const pinia = createPinia();
    const userStore = useUserStore(pinia);
    userStore.user = { id: "me" } as never;
    const fetchUserInfo = vi.spyOn(userStore, "fetchUserInfo").mockResolvedValue(undefined);
    getGroups.mockResolvedValueOnce([{ ...makeGroup("Paris trip"), balances: [myBalance("Paris trip", "20", "EUR")] }]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    expect(wrapper.get(TOTAL_BALANCE).text()).toContain("+");
    expect(fetchUserInfo).not.toHaveBeenCalled();

    getGroups.mockResolvedValueOnce([
      { ...makeGroup("Updated trip"), balances: [myBalance("Updated trip", "-50", "EUR")] },
    ]);
    await useQueryCache(pinia).invalidateQueries({ key: ["getGroups"] });
    await flushPromises();

    expect(wrapper.get(TOTAL_BALANCE).text()).toContain("−");
    expect(fetchUserInfo).not.toHaveBeenCalled();
  });

  it("makes each group row a link to the group", async () => {
    const wrapper = mountPage();
    await flushPromises();

    const row = wrapper.findAllComponents(RouterLinkStub).find((link) => link.text().includes("Paris trip"));

    expect(row?.props("to")).toEqual({ name: "groupDetail", params: { groupId: "Paris trip" } });
  });

  it("makes the Create group row a link that keeps the place to return to", async () => {
    const wrapper = mountPage();
    await flushPromises();
    const snapshot = vi.spyOn(useRouterHistoryStore(), "takeSnapshot").mockImplementation(() => undefined);

    const row = wrapper.get('[data-testid="home-create-group"]');
    await row.trigger("click");

    const links = wrapper.findAllComponents(RouterLinkStub);
    expect(links[links.length - 1]?.props("to")).toEqual({ name: "createGroup" });
    expect(snapshot).toHaveBeenCalledOnce();
  });

  it("puts the owed and the owing amounts of a group on two lines, each with its own label", async () => {
    const pinia = createPinia();
    const userStore = useUserStore(pinia);
    userStore.user = { id: "me" } as never;
    getGroups.mockResolvedValueOnce([
      {
        ...makeGroup("Ski trip"),
        balances: [
          myBalance("Ski trip", "1250", "USD"),
          myBalance("Ski trip", "-34000", "JPY"),
          myBalance("Ski trip", "-12", "EUR"),
        ],
      },
    ]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    const row = wrapper.findAllComponents(RouterLinkStub).find((link) => link.text().includes("Ski trip"))!;
    const lines = row.findAll("p > span").filter((line) => /home-you-(lent|owe)/.test(line.text()));

    expect(lines.map((line) => line.get("span").text())).toEqual(["home-you-lent", "home-you-owe"]);
    expect(lines.map((line) => line.findAll("number-flow-vue").length)).toEqual([1, 2]);
  });

  it("says No expenses for a group with no expenses, and All settled up for a 0.00 balance", async () => {
    const pinia = createPinia();
    useUserStore(pinia).user = { id: "me" } as never;
    getGroups.mockResolvedValueOnce([
      { ...makeGroup("New flat"), transactionCount: 0 },
      { ...makeGroup("Book club", 1), balances: [myBalance("Book club", "0.00", "USD")] },
    ]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    const rows = wrapper.findAllComponents(RouterLinkStub);
    expect(rows.find((row) => row.text().includes("New flat"))?.text()).toContain("home-no-expenses");
    expect(rows.find((row) => row.text().includes("Book club"))?.text()).toContain("home-all-settled-up");
  });

  it("shows the total in the most used currency with a sign, and opens the details only for two or more totals", async () => {
    const pinia = createPinia();
    useUserStore(pinia).user = { id: "me" } as never;
    getGroups.mockResolvedValueOnce([
      { ...makeGroup("Lisbon"), balances: [myBalance("Lisbon", "20", "EUR")] },
      { ...makeGroup("Tokyo", 1), balances: [myBalance("Tokyo", "-900", "JPY")] },
    ]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    const total = wrapper.get(TOTAL_BALANCE);
    expect(total.element.tagName).toBe("BUTTON");
    expect(total.text()).toContain("+");

    getGroups.mockResolvedValueOnce([{ ...makeGroup("Lisbon"), balances: [myBalance("Lisbon", "20", "EUR")] }]);
    await useQueryCache(pinia).invalidateQueries({ key: ["getGroups"] });
    await flushPromises();
    expect(wrapper.get(TOTAL_BALANCE).element.tagName).toBe("DIV");
  });

  it("sorts the rows from the filter sheet and keeps the sheet open", async () => {
    getGroups.mockResolvedValueOnce([makeGroup("Bali", 2), makeGroup("Aaron", 5), makeGroup("Camping", 1)]);
    const wrapper = mountPage();
    await flushPromises();
    const names = ["Aaron", "Bali", "Camping"];

    expect(rowNames(wrapper, names)).toEqual(["Camping", "Bali", "Aaron"]);

    await openFilterSheet(wrapper);
    sheetButton('[data-sort="name"]').click();
    await flushPromises();

    expect(rowNames(wrapper, names)).toEqual(["Aaron", "Bali", "Camping"]);
    expect(localStorage.getItem("home-group-sort")).toBe("name");
    expect(document.querySelector('[data-sort="name"]')?.getAttribute("aria-checked")).toBe("true");
  });

  it.each([
    ["name", ["Aaron", "Bali"]],
    // "unsettled" was retired when the "Not settled" filter replaced it.
    ["unsettled", ["Bali", "Aaron"]],
    ["owed", ["Bali", "Aaron"]],
  ])("uses the stored sort %s or falls back to recent", async (storedSort, expected) => {
    getGroups.mockResolvedValueOnce([makeGroup("Bali", 2), makeGroup("Aaron", 5)]);
    localStorage.setItem("home-group-sort", storedSort);
    const wrapper = mountPage();
    await flushPromises();

    expect(rowNames(wrapper, ["Aaron", "Bali"])).toEqual(expected);
  });
});

/** Opens the full filter-and-sort sheet from the search field button. */
async function openFilterSheet(wrapper: ReturnType<typeof mountPage>) {
  await wrapper.get(FILTER_BUTTON).trigger("click");
  await flushPromises();
}

/** Returns a button inside the open sheet portal mounted on `document.body`. */
function sheetButton(selector: string) {
  const button = document.querySelector<HTMLButtonElement>(selector);
  if (!button) throw new Error(`No ${selector} in the sheet`);
  return button;
}

/** Returns the numeric group count shown inside a filter tile. */
function tileCount(filter: string) {
  return sheetButton(`[data-filter="${filter}"]`).textContent?.replace(/\D/g, "");
}

/** Mounts `HomePage` with one owed group, one owing group, and one settled group. */
function mountFilteredPage() {
  const pinia = createPinia();
  useUserStore(pinia).user = { id: "me" } as never;
  const owed = { ...makeGroup("Owed", 1), balances: [myBalance("Owed", "20", "USD")] };
  const owes = { ...makeGroup("Owes", 2), balances: [myBalance("Owes", "-5", "USD")] };
  const even = { ...makeGroup("Even", 3), balances: [myBalance("Even", "0", "USD")] };
  getGroups.mockResolvedValueOnce([owed, owes, even]);
  return mountPage(pinia);
}

describe("HomePage filter", () => {
  const names = ["Owed", "Owes", "Even"];

  it("keeps the pill row inert and shows zero active filters when no filter is selected", async () => {
    const wrapper = mountFilteredPage();
    await flushPromises();

    expect(wrapper.get(FILTER_PILLS).find("[inert]").exists()).toBe(true);
    expect(wrapper.get(FILTER_BUTTON).attributes("aria-label")).toBe("home-filter-button 0");
    expect(rowNames(wrapper, names)).toEqual(["Owed", "Owes", "Even"]);
  });

  it("filters matching groups, reveals the sort and filter pills, and hides Create group", async () => {
    const wrapper = mountFilteredPage();
    await flushPromises();

    await openFilterSheet(wrapper);
    sheetButton('[data-filter="owe"]').click();
    await flushPromises();

    expect(rowNames(wrapper, names)).toEqual(["Owes"]);
    expect(wrapper.get(FILTER_PILLS).find("[inert]").exists()).toBe(false);
    expect(wrapper.get(FILTER_BUTTON).attributes("aria-label")).toBe("home-filter-button 1");
    const pills = wrapper.get(FILTER_PILLS).findAll("button");
    expect(pills.map((pill) => pill.attributes("data-testid"))).toEqual(["home-sort-pill", "home-filter-pill"]);
    expect(pills[1]?.text()).toBe("home-filter-owe");
    expect(wrapper.find('[data-testid="home-create-group"]').exists()).toBe(false);
  });

  it("displays the matching group count inside each filter tile", async () => {
    const wrapper = mountFilteredPage();
    await flushPromises();

    await openFilterSheet(wrapper);

    expect(["all", "unsettled", "owed", "owe"].map(tileCount)).toEqual(["3", "2", "1", "1"]);
  });

  it("shows Clear in the full sheet only when a filter is active and preserves the sort", async () => {
    localStorage.setItem("home-group-sort", "name");
    const wrapper = mountFilteredPage();
    await flushPromises();
    await openFilterSheet(wrapper);

    expect(document.querySelector('[data-testid="home-filter-clear"]')).toBeNull();

    sheetButton('[data-filter="owed"]').click();
    await flushPromises();
    sheetButton('[data-testid="home-filter-clear"]').click();
    await flushPromises();

    expect(rowNames(wrapper, names)).toEqual(["Even", "Owed", "Owes"]);
    expect(localStorage.getItem("home-group-sort")).toBe("name");
  });

  it("opens a single-section sheet from a pill and closes it after choosing an option", async () => {
    activeHomeFilter.value = "owe";
    const wrapper = mountFilteredPage();
    await flushPromises();

    await wrapper.get('[data-testid="home-filter-pill"]').trigger("click");
    await flushPromises();

    expect(document.querySelector("[data-sort]")).toBeNull();
    sheetButton('[data-filter="owed"]').click();
    await flushPromises();

    expect(rowNames(wrapper, names)).toEqual(["Owed"]);
    expect(document.querySelector("[data-filter]")).toBeNull();
  });

  it("shows the filter empty state alongside the total balance and clears the filter on tap", async () => {
    const pinia = createPinia();
    useUserStore(pinia).user = { id: "me" } as never;
    getGroups.mockResolvedValueOnce([{ ...makeGroup("Even"), balances: [myBalance("Even", "0", "USD")] }]);
    activeHomeFilter.value = "owe";
    const wrapper = mountPage(pinia);
    await flushPromises();

    expect(wrapper.text()).toContain("home-filter-empty-owe");
    expect(wrapper.find(TOTAL_BALANCE).exists()).toBe(true);
    expect(wrapper.findAll('[role="status"]').map((status) => status.text())).toContain("home-filter-empty-owe");

    await wrapper.get(NO_RESULTS_CLEAR).trigger("click");

    expect(activeHomeFilter.value).toBe("all");
    expect(wrapper.text()).toContain("Even");
  });

  it("preserves the active filter when HomePage remounts", async () => {
    activeHomeFilter.value = "owed";
    const firstMount = mountFilteredPage();
    await flushPromises();
    firstMount.unmount();

    const secondMount = mountFilteredPage();
    await flushPromises();

    expect(rowNames(secondMount, names)).toEqual(["Owed"]);
  });
});

describe("HomePage search states", () => {
  it("shows the no-result state, not the new-user state, when the search finds no group", async () => {
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.get("input").setValue("  zzz ");

    expect(wrapper.get("h2").text()).toBe("home-no-results-title zzz");
    expect(wrapper.findAll('[role="status"]').map((status) => status.text())).toContain("home-no-results-title zzz");
    expect(wrapper.text()).not.toContain(NEW_USER_TITLE);
    expect(wrapper.find('[data-testid="home-create-group"]').exists()).toBe(true);
    expect(wrapper.find(FILTER_PILLS).exists()).toBe(false);
  });

  it("shows the group and no no-result state when the search finds a group", async () => {
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.get("input").setValue("PARIS");

    expect(wrapper.find(NO_RESULTS_CLEAR).exists()).toBe(false);
    expect(wrapper.text()).toContain("Paris trip");
    expect(wrapper.find(FILTER_PILLS).exists()).toBe(true);
  });

  it("treats a keyword of only spaces as no search", async () => {
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.get("input").setValue("   ");

    expect(wrapper.find(NO_RESULTS_CLEAR).exists()).toBe(false);
    expect(wrapper.text()).toContain("Paris trip");
  });

  it("returns to the list when the user taps the clear button of the no-result state", async () => {
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.get("input").setValue("zzz");
    await wrapper.get(NO_RESULTS_CLEAR).trigger("click");

    expect(wrapper.get("input").element.value).toBe("");
    expect(wrapper.find(NO_RESULTS_CLEAR).exists()).toBe(false);
    expect(wrapper.text()).toContain("Paris trip");
  });

  it("shows the new-user state when the user has no groups, also during a search", async () => {
    getGroups.mockResolvedValueOnce([]);
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain(NEW_USER_TITLE);

    await wrapper.get("input").setValue("zzz");

    expect(wrapper.text()).toContain(NEW_USER_TITLE);
    expect(wrapper.find(NO_RESULTS_CLEAR).exists()).toBe(false);
  });
});

/** Returns the labels of the buttons in the main content, from top to bottom, without the floating button. */
function contentButtons(wrapper: ReturnType<typeof mountPage>) {
  return wrapper
    .findAll("button")
    .filter((button) => !button.classes("fixed") && button.text().startsWith("home-button"))
    .map((button) => button.text());
}

describe("HomePage empty state", () => {
  const FLOATING_BUTTON = 'button.fixed[aria-label="home-button-record-expense"]';

  it("offers only Create group, with no floating button, to a person with no groups and no friends", async () => {
    const pinia = createPinia();
    useUserStore(pinia).user = { friends: [], id: "me" } as never;
    getGroups.mockResolvedValueOnce([]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    expect(contentButtons(wrapper)).toEqual(["home-button-create-group"]);
    expect(wrapper.find(FLOATING_BUTTON).exists()).toBe(false);
  });

  it("puts Create group above Record new expense when the person has a friend", async () => {
    const pinia = createPinia();
    useUserStore(pinia).user = { friends: [{ friendUser: { id: "f1" } }], id: "me" } as never;
    getGroups.mockResolvedValueOnce([]);
    const wrapper = mountPage(pinia);
    await flushPromises();

    expect(contentButtons(wrapper)).toEqual(["home-button-create-group", "home-button-record-expense"]);
    expect(wrapper.find(FLOATING_BUTTON).exists()).toBe(false);
  });

  it("keeps the floating button while the groups load and when the person has groups", async () => {
    let resolveRequest!: (groups: GroupDto[]) => void;
    getGroups.mockReturnValueOnce(
      new Promise<GroupDto[]>((resolve) => {
        resolveRequest = resolve;
      })
    );
    const wrapper = mountPage();
    await nextTick();

    expect(wrapper.find(FLOATING_BUTTON).exists()).toBe(true);

    resolveRequest([makeGroup("Paris trip")]);
    await flushPromises();

    expect(wrapper.find(FLOATING_BUTTON).exists()).toBe(true);
  });
});

describe("HomePage load states", () => {
  it("shows a skeleton that a screen reader skips, and reads the loading text, during the first load", async () => {
    let resolveRequest!: (groups: GroupDto[]) => void;
    const request = new Promise<GroupDto[]>((resolve) => {
      resolveRequest = resolve;
    });
    getGroups.mockReturnValueOnce(request);
    const wrapper = mountPage();
    await nextTick();

    expect(wrapper.get(SKELETON).attributes("aria-hidden")).toBe("true");
    expect(wrapper.text()).toContain("home-status-loading");

    resolveRequest([]);
    await flushPromises();
  });

  it("shows a retry notice when the first load fails and shows groups when the retry succeeds", async () => {
    getGroups.mockRejectedValueOnce(new Error("Groups unavailable"));
    const wrapper = mountPage();
    await flushPromises();

    const notice = wrapper.get(LOAD_ERROR);

    expect(notice.attributes("role")).toBe("alert");
    expect(notice.text()).toContain("home-error-loading-groups");
    expect(wrapper.find(SKELETON).exists()).toBe(false);

    await notice.get("button").trigger("click");
    await flushPromises();

    expect(wrapper.find(LOAD_ERROR).exists()).toBe(false);
    expect(wrapper.text()).toContain("Paris trip");
  });

  it("keeps the notice during a retry and restores the button if the retry fails", async () => {
    let rejectRetry!: (error: Error) => void;
    const retryRequest = new Promise<GroupDto[]>((_, reject) => {
      rejectRetry = reject;
    });
    getGroups.mockRejectedValueOnce(new Error("Groups unavailable")).mockReturnValueOnce(retryRequest);
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.get(`${LOAD_ERROR} button`).trigger("click");

    expect(wrapper.get(`${LOAD_ERROR} button`).attributes("aria-busy")).toBe("true");
    expect(wrapper.text()).toContain("home-status-loading");

    rejectRetry(new Error("Groups still unavailable"));
    await flushPromises();

    expect(wrapper.get(`${LOAD_ERROR} button`).attributes("aria-busy")).toBeUndefined();
    expect(wrapper.findAll('[role="status"]').map((status) => status.text())).toContain("home-error-loading-groups");
  });

  it("keeps the old list and shows no notice when a refresh fails", async () => {
    const pinia = createPinia();
    const wrapper = mountPage(pinia);
    await flushPromises();
    getGroups.mockRejectedValueOnce(new Error("Groups unavailable"));

    await useQueryCache(pinia)
      .invalidateQueries({ key: ["getGroups"] })
      .catch(() => {});
    await flushPromises();

    expect(wrapper.find(LOAD_ERROR).exists()).toBe(false);
    expect(wrapper.text()).toContain("Paris trip");
  });
});
