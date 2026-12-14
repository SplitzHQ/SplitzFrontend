import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { patternShapes, SIGN_IN_PATTERN } from "../brand-pattern";
import BrandPattern from "../BrandPattern.vue";

/** Euclidean distance from the center of a 200x200 box. */
function distanceFromCenter(shape: { cx: number; cy: number }): number {
  return Math.hypot(shape.cx - 100, shape.cy - 100);
}

describe("patternShapes", () => {
  const { kind, settings } = SIGN_IN_PATTERN;

  it("alternates dots and diamonds in a checker grid", () => {
    const shapes = patternShapes(kind, settings, 200, 200);
    const dots = shapes.filter((shape) => shape.role === "dot");
    const diamonds = shapes.filter((shape) => shape.role === "diamond");

    expect(shapes.length).toBeGreaterThan(0);
    expect(Math.abs(dots.length - diamonds.length)).toBeLessThanOrEqual(1);
    // Dots keep rounded corners while diamonds have sharp corners.
    expect(dots.every((shape) => shape.rx > 0)).toBe(true);
    expect(diamonds.every((shape) => shape.rx === 0)).toBe(true);
  });

  it("scales shapes up and blends toward the diamond color away from the radial center", () => {
    const dots = patternShapes(kind, settings, 200, 200).filter((shape) => shape.role === "dot");
    const nearCenter = dots.reduce((closest, shape) =>
      distanceFromCenter(shape) < distanceFromCenter(closest) ? shape : closest
    );
    const outerRing = dots
      .filter((shape) => distanceFromCenter(shape) < 140)
      .reduce((farthest, shape) => (distanceFromCenter(shape) > distanceFromCenter(farthest) ? shape : farthest));

    expect(outerRing.size).toBeGreaterThan(nearCenter.size);
    expect(outerRing.mix).toBeGreaterThan(nearCenter.mix);
  });

  it("morphs dots into diamonds across the field in morph mode", () => {
    const shapes = patternShapes(
      "morph",
      { ...settings, direction: "ltr", ease: "linear", shape: true },
      200,
      100
    ).filter((shape) => shape.cx >= 0 && shape.cx <= 200);

    const leftmost = shapes.reduce((best, shape) => (shape.cx < best.cx ? shape : best));
    const rightmost = shapes.reduce((best, shape) => (shape.cx > best.cx ? shape : best));

    expect(leftmost.role).toBe("dot");
    expect(leftmost.rx).toBeGreaterThan(rightmost.rx);
    expect(rightmost.role).toBe("diamond");
  });

  it("produces identical output for identical inputs", () => {
    expect(patternShapes(kind, settings, 120, 80)).toEqual(patternShapes(kind, settings, 120, 80));
  });
});

describe("BrandPattern", () => {
  it("marks the decorative wrapper as hidden from assistive technology", () => {
    const root = mount(BrandPattern, { props: { pattern: SIGN_IN_PATTERN } }).get("div");

    expect(root.attributes("aria-hidden")).toBe("true");
  });
});
