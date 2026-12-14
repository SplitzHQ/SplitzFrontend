import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { backdropShapes, SIGN_IN_BACKDROP } from "../brand-backdrop";
import BrandBackdrop from "../BrandBackdrop.vue";

/** Euclidean distance from the center of a 200x200 box. */
function distanceFromCenter(shape: { cx: number; cy: number }): number {
  return Math.hypot(shape.cx - 100, shape.cy - 100);
}

describe("backdropShapes", () => {
  it("alternates dots and diamonds in a checker grid", () => {
    const shapes = backdropShapes(SIGN_IN_BACKDROP, 200, 200);
    const dots = shapes.filter((shape) => shape.role === "dot");
    const diamonds = shapes.filter((shape) => shape.role === "diamond");

    expect(shapes.length).toBeGreaterThan(0);
    expect(Math.abs(dots.length - diamonds.length)).toBeLessThanOrEqual(1);
    // Dots keep rounded corners while diamonds have sharp corners.
    expect(dots.every((shape) => shape.rx > 0)).toBe(true);
    expect(diamonds.every((shape) => shape.rx === 0)).toBe(true);
  });

  it("scales shapes up and blends toward the diamond color away from the radial center", () => {
    const dots = backdropShapes(SIGN_IN_BACKDROP, 200, 200).filter((shape) => shape.role === "dot");
    const nearCenter = dots.reduce((closest, shape) =>
      distanceFromCenter(shape) < distanceFromCenter(closest) ? shape : closest
    );
    const outerRing = dots
      .filter((shape) => distanceFromCenter(shape) < 140)
      .reduce((farthest, shape) => (distanceFromCenter(shape) > distanceFromCenter(farthest) ? shape : farthest));

    expect(outerRing.size).toBeGreaterThan(nearCenter.size);
    expect(outerRing.mix).toBeGreaterThan(nearCenter.mix);
  });

  it("produces identical output for identical inputs", () => {
    expect(backdropShapes(SIGN_IN_BACKDROP, 120, 80)).toEqual(backdropShapes(SIGN_IN_BACKDROP, 120, 80));
  });
});

describe("BrandBackdrop", () => {
  it("marks the decorative wrapper as hidden from assistive technology", () => {
    const root = mount(BrandBackdrop, { props: { config: SIGN_IN_BACKDROP } }).get("div");

    expect(root.attributes("aria-hidden")).toBe("true");
  });
});
