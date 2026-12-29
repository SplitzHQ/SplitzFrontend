import { describe, expect, it } from "vitest";

import { AVATAR_TONES, avatarInitial, avatarTone } from "../avatar-initial";

describe("avatarInitial", () => {
  it("returns the first character in upper case", () => {
    expect(avatarInitial("maru")).toBe("M");
    expect(avatarInitial("小明")).toBe("小");
  });

  it("ignores the spaces around the name", () => {
    expect(avatarInitial("  alex")).toBe("A");
  });

  it("keeps a character with more than one code unit in one piece", () => {
    expect(avatarInitial("😀 Sam")).toBe("😀");
  });

  it("returns null for an empty name", () => {
    expect(avatarInitial("  ")).toBeNull();
  });
});

describe("avatarTone", () => {
  it("returns the same family for the same name", () => {
    expect(avatarTone("Alex Chen")).toBe(avatarTone("Alex Chen"));
  });

  it("uses more than one family", () => {
    const tones = new Set(["Alex Chen", "Tom", "小红", "小明", "Yuki", "maru", "Sam"].map(avatarTone));
    expect(tones.size).toBe(AVATAR_TONES.length);
  });
});
