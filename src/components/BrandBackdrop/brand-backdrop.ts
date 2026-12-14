/**
 * Procedural generator for in-app Splitz brand backdrops.
 *
 * Builds an alternating checkerboard grid of the glyph's dot and diamond shapes.
 * A smoothstepped radial field runs from the box center outward, scaling shapes up and shifting their color from the
 * dot token toward the diamond token.
 *
 * Component rules live in `brand-backdrop.usage.ts`; brand-wide pattern rules live in
 * `src/components/BrandWordmark/brand.usage.ts`. The full exploratory playground generator lives separately in
 * `devtools/patterns/brand-pattern.ts`.
 */

/**
 * Shape colors for transparent in-app backdrops.
 * Uses `util-color-brand` CSS variables so the backdrop adapts automatically to light and dark themes.
 */
export const BACKDROP_COLORS = {
  diamond: "var(--util-color-brand-700)",
  dot: "var(--util-color-brand-300)",
} as const;

/** Ratio of diamond tip reach to dot radius, taken from the 600-unit glyph grid in `brand-glyph.ts`. */
export const DIAMOND_PER_DOT = 56.9 / 50;

/**
 * Spatial fade mask applied by `BrandBackdrop`.
 * `corner` keeps shapes visible in the top-right corner and fades them out toward the bottom-left.
 */
export type BackdropFade = "none" | "corner";

/** Configuration for an in-app brand backdrop. Lengths are in CSS pixels. */
export interface BackdropConfig {
  /** Base repeat size in CSS pixels. */
  cell: number;
  /** Grid density multiplier along both axes (1 is the default). */
  density: number;
  /** Shape size multiplier relative to the cell (1 is the default). */
  scale: number;
  /** Minimum shape size ratio at the center of the radial field (0 to 1). */
  sizeFrom: number;
  /** Opacity applied to all shapes together (0 to 1). */
  opacity: number;
  /** Fade mask applied over the backdrop container. */
  fade: BackdropFade;
}

/**
 * A single generated shape rendered as a 45-degree rotated `<rect>`.
 * Dots use `rx = size / 2` (circle); diamonds use `rx = 0` (sharp diamond).
 */
export interface BackdropShape {
  role: "dot" | "diamond";
  cx: number;
  cy: number;
  /** Square side length before 45-degree rotation. */
  size: number;
  rx: number;
  /** Color blend from the dot token (0) to the diamond token (1). */
  mix: number;
}

/**
 * Top-right corner backdrop for signed-out account pages (`AuthShell`).
 * Chosen in prototype `2026-11-06-sign-in-pattern` (SPZ-100): static radial checker.
 * Referenced by `brand.usage.ts` as the `signIn` preset.
 */
export const SIGN_IN_BACKDROP: BackdropConfig = {
  cell: 64,
  density: 1.3,
  fade: "corner",
  opacity: 0.05,
  scale: 1,
  sizeFrom: 0.6,
};

const DOT_RADIUS_RATIO = 0.2;
const MIN_SHAPE_SIZE = 0.5;

/** Clamps a number to the closed interval [0, 1]. */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Hermite smoothstep interpolation over [0, 1]. */
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Normalized radial progress in [0, 1], eased with smoothstep from the box center to its corners. */
function radialProgress(x: number, y: number, width: number, height: number): number {
  const halfDiagonal = Math.hypot(width, height) / 2;
  const distanceFromCenter = Math.hypot(x - width / 2, y - height / 2);
  return smoothstep(clamp01(distanceFromCenter / halfDiagonal));
}

/** Generates the alternating dot-and-diamond checker shapes that cover a box of `width` by `height` CSS pixels. */
export function backdropShapes(config: BackdropConfig, width: number, height: number): BackdropShape[] {
  const step = config.cell / 2 / config.density;
  const dotRadius = step * DOT_RADIUS_RATIO * config.scale;
  // A dot fits inside a square of side 2r; a rotated square (diamond) with tip distance d has side d * sqrt(2).
  const dotBaseSize = 2 * dotRadius;
  const diamondBaseSize = dotRadius * DIAMOND_PER_DOT * Math.SQRT2;

  // Walk one extra ring of cells beyond the box edges so edge shapes never stop abruptly inside the frame.
  const cols = Math.ceil(width / step) + 1;
  const rows = Math.ceil(height / step) + 1;
  const shapes: BackdropShape[] = [];

  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      const cx = col * step + step / 2;
      const cy = row * step + step / 2;
      const isDot = (col + row) % 2 === 0;
      const progress = radialProgress(cx, cy, width, height);
      const sizeFactor = config.sizeFrom + (1 - config.sizeFrom) * progress;
      const size = Math.max(MIN_SHAPE_SIZE, (isDot ? dotBaseSize : diamondBaseSize) * sizeFactor);

      shapes.push({
        cx,
        cy,
        mix: progress,
        role: isDot ? "dot" : "diamond",
        rx: isDot ? size / 2 : 0,
        size,
      });
    }
  }

  return shapes;
}
