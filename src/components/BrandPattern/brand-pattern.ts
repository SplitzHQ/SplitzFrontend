/**
 * Procedural generator for Splitz brand patterns.
 *
 * A normalized scalar field (0 to 1) runs across the target box. Pattern settings choose how that field drives shape
 * morphing (dot to diamond), color blending, size scaling, and stroke width.
 *
 * - `morph`: staggered rows where each second row shifts by half a cell; dots gradually sharpen into diamonds.
 * - `checker`: alternating dots and diamonds on a regular grid with fixed shape roles.
 *
 * Shared by `BrandPattern.vue` in the app and the Patterns tool in `devtools/patterns/` so both render the same output.
 * Usage rules live in `src/components/BrandWordmark/brand.usage.ts` and `brand-pattern.usage.ts`.
 */

// ---------------------------------------------------------------------------
// Public options and types
// ---------------------------------------------------------------------------

export const PATTERN_KINDS = ["morph", "checker"] as const;
export type PatternKind = (typeof PATTERN_KINDS)[number];

export const FIELD_DIRECTIONS = ["ltr", "ttb", "diagonal", "radial", "wave", "noise"] as const;
/** Direction or spatial function along which the pattern field progresses from 0 to 1. */
export type FieldDirection = (typeof FIELD_DIRECTIONS)[number];

export const EASES = ["linear", "in", "out", "inOut", "steps"] as const;
/** Easing curve applied to the raw field value before computing shape properties. */
export type EaseId = (typeof EASES)[number];

export const FILL_MODES = ["solid", "outline", "split", "grow"] as const;
/**
 * How each shape is painted:
 * - `solid`: filled shapes.
 * - `outline`: stroked shapes.
 * - `split`: outlined dots paired with solid diamonds.
 * - `grow`: stroke widens along the field until shapes become solid.
 */
export type FillMode = (typeof FILL_MODES)[number];

export const GROUNDS = ["white", "tint", "brand", "deep"] as const;
/** Named surface palette used by the devtools Patterns tool when rendering patterns with a background ground. */
export type GroundId = (typeof GROUNDS)[number];

/** Configuration for a pattern. Lengths use the coordinate units of the target box (CSS pixels in the app). */
export interface PatternSettings {
  /** Base repeat size in box units. */
  cell: number;
  /** Shape size multiplier relative to the cell (1 is the default). */
  scale: number;
  /** Seed for deterministic random sampling in the `noise` direction. */
  seed: number;
  /** Grid density multiplier along both axes (1 is the default). */
  density: number;
  direction: FieldDirection;
  /** Flips the field direction so progression starts from the opposite side. */
  reverse: boolean;
  ease: EaseId;
  /** Blends shape color from the dot token toward the diamond token along the field. */
  color: boolean;
  /** Scales shape size from `sizeFrom` up to full size along the field. */
  sizeRamp: boolean;
  /** Minimum size ratio when `sizeRamp` is enabled. */
  sizeFrom: number;
  /** Morphs dots into diamonds along the field (applies to `morph` only). */
  shape: boolean;
  fill: FillMode;
  /** Outline stroke width. In `grow` mode, this is the starting stroke width. */
  stroke: number;
  ground: GroundId;
  /** Opacity applied to all shapes together (0 to 1). */
  opacity: number;
  /**
   * Optional offset added to the field after `reverse` (defaults to 0).
   * Negative values pull shapes back toward the start state; used by motion prototypes.
   */
  shift?: number;
}

/**
 * A single generated shape: a square rotated 45 degrees with variable corner radius.
 * Full corner radius produces a dot (circle); zero corner radius produces a diamond.
 */
export interface PatternShape {
  kind: "rect";
  /** Glyph part this shape corresponds to. */
  role: "dot" | "diamond";
  cx: number;
  cy: number;
  /** Square side length before rotation (inset by stroke width when outlined). */
  size: number;
  rx: number;
  rotate: number;
  /** Color blend from the dot color (0) to the diamond color (1). */
  mix: number;
  /** When set, renders the shape as an outline with this stroke width instead of a solid fill. */
  outline?: number;
}

/**
 * Spatial fade mask applied by `BrandPattern`.
 * `corner` keeps shapes visible in the top-right corner and fades them out toward the bottom-left.
 */
export type AppPatternFade = "none" | "corner";

/** Complete pattern preset rendered in the app. */
export interface AppPattern {
  kind: PatternKind;
  settings: PatternSettings;
  fade: AppPatternFade;
}

// ---------------------------------------------------------------------------
// Constants and app presets
// ---------------------------------------------------------------------------

/**
 * Shape colors for transparent in-app patterns.
 * Uses `util-color-brand` CSS variables so the pattern adapts automatically to light and dark themes.
 */
export const PATTERN_COLORS = {
  diamond: "var(--util-color-brand-700)",
  dot: "var(--util-color-brand-300)",
} as const;

/**
 * Ratio of diamond tip reach to dot radius, taken from the 600-unit glyph grid in `brand-glyph.ts`.
 */
export const DIAMOND_PER_DOT = 56.9 / 50;

/**
 * Top-right corner pattern for signed-out account pages (`AuthShell`).
 * Chosen in prototype `2026-11-06-sign-in-pattern` (SPZ-100): static checker with a radial field.
 * Referenced by `brand.usage.ts` as the `signIn` preset.
 */
export const SIGN_IN_PATTERN: AppPattern = {
  fade: "corner",
  kind: "checker",
  settings: {
    cell: 64,
    color: true,
    density: 1.3,
    direction: "radial",
    ease: "inOut",
    fill: "solid",
    ground: "white",
    opacity: 0.05,
    reverse: false,
    scale: 1,
    seed: 7,
    shape: false,
    sizeFrom: 0.6,
    sizeRamp: true,
    stroke: 0.8,
  },
};

// Geometry and field tuning constants.
const WAVE_CYCLES = 2.4;
const WAVE_AMPLITUDE = 0.16;
const NOISE_CELL_SCALE = 1.1;
const NOISE_RANGE_MIN = 0.3;
const NOISE_RANGE_SPAN = 0.4;
const EASE_STEP_COUNT = 4;
const GROW_SOLID_THRESHOLD = 0.98;
const MIN_INNER_SIZE = 0.5;
const MORPH_SIZE_RATIO = 0.46;
const CHECKER_DOT_RADIUS_RATIO = 0.2;

/** Internal dimensions and base sizing passed to field and shape generators. */
interface PatternInput {
  width: number;
  height: number;
  cell: number;
  scale: number;
  seed: number;
}

// ---------------------------------------------------------------------------
// Math, grid, and noise helpers (also exported for devtools/patterns)
// ---------------------------------------------------------------------------

/** Clamps a number to the closed interval [0, 1]. */
export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Hermite smoothstep interpolation over [0, 1]. */
export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/** Deterministic PRNG (mulberry32) returning values in [0, 1). */
export function seeded(seed: number): () => number {
  let state = Math.trunc(seed * 2654435761) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Iterates over every grid cell intersecting the box, plus one extra ring of cells on each side
 * so shifted rows and edge shapes never clip abruptly at the boundary.
 */
export function eachCell(
  input: { width: number; height: number },
  step: number,
  draw: (x: number, y: number, col: number, row: number) => void
): void {
  const cols = Math.ceil(input.width / step) + 1;
  const rows = Math.ceil(input.height / step) + 1;
  for (let row = -1; row <= rows; row++) {
    for (let col = -1; col <= cols; col++) {
      draw(col * step, row * step, col, row);
    }
  }
}

/** Deterministic pseudo-random lattice value in [0, 1) at integer grid coordinates. */
function latticeValue(seed: number, ix: number, iy: number): number {
  return seeded(seed * 7919 + ix * 374_761 + iy * 668_265)();
}

/** Smooth 2D value noise in [0, 1] bilinearly interpolated with smoothstep. */
export function valueNoise(seed: number, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const top = latticeValue(seed, ix, iy) * (1 - fx) + latticeValue(seed, ix + 1, iy) * fx;
  const bottom = latticeValue(seed, ix, iy + 1) * (1 - fx) + latticeValue(seed, ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}

// ---------------------------------------------------------------------------
// Field evaluation and shape construction
// ---------------------------------------------------------------------------

const EASING_FUNCTIONS: Record<EaseId, (t: number) => number> = {
  in: (t) => t * t * t,
  inOut: smoothstep,
  linear: (t) => t,
  out: (t) => 1 - (1 - t) ** 3,
  // Quantizes to 4 even levels: 0, 1/3, 2/3, 1.
  steps: (t) => Math.min(EASE_STEP_COUNT - 1, Math.floor(t * EASE_STEP_COUNT)) / (EASE_STEP_COUNT - 1),
};

/** Computes the raw (unclamped, uneased) field value at `(x, y)` for the chosen direction. */
function rawFieldAt(input: PatternInput, direction: FieldDirection, x: number, y: number): number {
  const { height, width } = input;
  switch (direction) {
    case "ltr":
      return x / width;
    case "ttb":
      return y / height;
    case "diagonal":
      return (x + y) / (width + height);
    case "radial":
      return Math.hypot(x - width / 2, y - height / 2) / (Math.hypot(width, height) / 2);
    case "wave":
      return (x + Math.sin((y / height) * Math.PI * WAVE_CYCLES) * width * WAVE_AMPLITUDE) / width;
    case "noise": {
      const scale = input.cell * NOISE_CELL_SCALE;
      return (valueNoise(input.seed, x / scale, y / scale) - NOISE_RANGE_MIN) / NOISE_RANGE_SPAN;
    }
  }
}

/** Evaluates the eased field progress in [0, 1] at `(x, y)` after applying `reverse` and `shift`. */
function fieldProgressAt(input: PatternInput, settings: PatternSettings, x: number, y: number): number {
  const raw = clamp01(rawFieldAt(input, settings.direction, x, y));
  const oriented = settings.reverse ? 1 - raw : raw;
  return EASING_FUNCTIONS[settings.ease](clamp01(oriented + (settings.shift ?? 0)));
}

/**
 * Resolves stroke width for a shape, or `undefined` when it should be filled solid.
 * Caps stroke width at `halfSize` so outlines never invert past the center.
 * In `grow` mode, stroke widens along `progress` until it meets `GROW_SOLID_THRESHOLD` and fills solid.
 */
function resolveStrokeWidth(
  fill: FillMode,
  isDot: boolean,
  progress: number,
  halfSize: number,
  strokeWidth: number
): number | undefined {
  const cappedStroke = Math.min(strokeWidth, halfSize);
  if (fill === "outline" || (fill === "split" && isDot)) return cappedStroke;
  if (fill === "grow") {
    return progress >= GROW_SOLID_THRESHOLD ? undefined : cappedStroke + (halfSize - cappedStroke) * progress;
  }
  return undefined;
}

/** Computes the size multiplier at a given field progress. */
function sizeFactorAt(settings: PatternSettings, progress: number): number {
  return settings.sizeRamp ? settings.sizeFrom + (1 - settings.sizeFrom) * progress : 1;
}

/** Computes the color blend ratio (0 = dot, 1 = diamond) for a shape. */
function resolveColorMix(settings: PatternSettings, progress: number, isDiamond: boolean): number {
  if (settings.color) return progress;
  return isDiamond ? 1 : 0;
}

/** Grid step spacing between adjacent cell centers. */
function gridStep(cell: number, density: number): number {
  return cell / 2 / density;
}

interface RoundedRectOptions {
  cx: number;
  cy: number;
  outerSize: number;
  /** 0 produces a circle (dot); 1 produces a sharp diamond. */
  morphProgress: number;
  stroke: number | undefined;
  mix: number;
}

/**
 * Builds a 45-degree rotated rounded square whose outer bounds match `outerSize`.
 * Insets the geometry by `stroke` so outlined shapes keep the same visual footprint as filled shapes.
 */
function createPatternRect({ cx, cy, outerSize, morphProgress, stroke, mix }: RoundedRectOptions): PatternShape {
  const innerSize = Math.max(MIN_INNER_SIZE, outerSize - (stroke ?? 0));
  return {
    cx,
    cy,
    kind: "rect",
    mix,
    outline: stroke,
    role: morphProgress > 0.5 ? "diamond" : "dot",
    rotate: 45,
    rx: Math.max(0, (innerSize / 2) * (1 - morphProgress)),
    size: innerSize,
  };
}

function generateMorphShapes(input: PatternInput, settings: PatternSettings): PatternShape[] {
  const step = gridStep(input.cell, settings.density);
  const baseSize = step * MORPH_SIZE_RATIO * input.scale;
  const shapes: PatternShape[] = [];

  eachCell(input, step, (x, y, _col, row) => {
    const rowOffset = row % 2 === 0 ? 0 : step / 2;
    const cx = x + step / 2 + rowOffset;
    const cy = y + step / 2;
    const progress = fieldProgressAt(input, settings, cx, cy);
    const morphProgress = settings.shape ? progress : 0;
    const outerSize = baseSize * sizeFactorAt(settings, progress);
    const stroke = resolveStrokeWidth(settings.fill, morphProgress < 0.5, progress, outerSize / 2, settings.stroke);

    shapes.push(
      createPatternRect({
        cx,
        cy,
        mix: resolveColorMix(settings, progress, morphProgress > 0.5),
        morphProgress,
        outerSize,
        stroke,
      })
    );
  });

  return shapes;
}

function generateCheckerShapes(input: PatternInput, settings: PatternSettings): PatternShape[] {
  const step = gridStep(input.cell, settings.density);
  const dotRadius = step * CHECKER_DOT_RADIUS_RATIO * input.scale;
  // A dot fits inside a square of side 2r. A rotated square (diamond) with tip distance d has side d * sqrt(2).
  const dotOuterSize = 2 * dotRadius;
  const diamondOuterSize = dotRadius * DIAMOND_PER_DOT * Math.SQRT2;
  const shapes: PatternShape[] = [];

  eachCell(input, step, (x, y, col, row) => {
    const cx = x + step / 2;
    const cy = y + step / 2;
    const isDot = (col + row) % 2 === 0;
    const progress = fieldProgressAt(input, settings, cx, cy);
    const outerSize = (isDot ? dotOuterSize : diamondOuterSize) * sizeFactorAt(settings, progress);
    const stroke = resolveStrokeWidth(settings.fill, isDot, progress, outerSize / 2, settings.stroke);

    shapes.push(
      createPatternRect({
        cx,
        cy,
        mix: resolveColorMix(settings, progress, !isDot),
        morphProgress: isDot ? 0 : 1,
        outerSize,
        stroke,
      })
    );
  });

  return shapes;
}

/** Generates all pattern shapes for a box of size `width` by `height`. */
export function patternShapes(
  kind: PatternKind,
  settings: PatternSettings,
  width: number,
  height: number
): PatternShape[] {
  const input: PatternInput = { cell: settings.cell, height, scale: settings.scale, seed: settings.seed, width };
  return kind === "morph" ? generateMorphShapes(input, settings) : generateCheckerShapes(input, settings);
}
