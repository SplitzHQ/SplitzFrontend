import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import type { UserListItem } from "../types";
import UserList from "../UserList.vue";

const sampleItems: UserListItem[] = [
  {
    __typename: "UserListItemFriend",
    friendUser: { id: "friend-1", photo: null, userName: "Alex" },
    id: "friend-1",
    remark: null,
  },
  {
    __typename: "UserListItemGroup",
    balances: [],
    groupId: "group-1",
    id: "group-1",
    lastActivityTime: new Date("2026-01-01T00:00:00Z"),
    members: [
      { id: "friend-1", photo: null, userName: "Alex" },
      { id: "friend-2", photo: null, userName: "Sam" },
    ],
    membersIdHash: "hash-1",
    name: "Weekend Trip",
    transactionCount: 2,
  },
];

describe("UserList", () => {
  it("renders friend rows as toggle buttons and group rows without aria-pressed", () => {
    const wrapper = mount(UserList, {
      props: {
        items: sampleItems,
        selectedItemsId: ["friend-1"],
        title: "Recent",
      },
    });

    const buttons = wrapper.findAll("button");
    expect(buttons).toHaveLength(2);

    expect(buttons[0].attributes("aria-pressed")).toBe("true");
    expect(buttons[0].text()).toContain("Alex");

    expect(buttons[1].attributes("aria-pressed")).toBeUndefined();
    expect(buttons[1].text()).toContain("Weekend Trip");
    expect(buttons[1].text()).toContain("Alex, Sam");
  });

  it("emits select with the clicked item ID", async () => {
    const wrapper = mount(UserList, {
      props: {
        items: sampleItems,
        selectedItemsId: [],
        title: "Recent",
      },
    });

    const buttons = wrapper.findAll("button");
    await buttons[0].trigger("click");
    await buttons[1].trigger("click");

    expect(wrapper.emitted("select")).toEqual([["friend-1"], ["group-1"]]);
  });
});
