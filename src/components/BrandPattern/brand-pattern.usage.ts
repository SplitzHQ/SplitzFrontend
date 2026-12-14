/**
 * Component usage rules for `BrandPattern`.
 * Brand-wide rules for where patterns may appear, presets, and opacity limits live in
 * `src/components/BrandWordmark/brand.usage.ts`.
 * App code never imports this file so usage documentation stays out of the bundle.
 */
import type { AccessibilityNote, RuleScope, UsageRule, UseInsteadRule } from "../usage-rules";
import type { AppPatternFade } from "./brand-pattern";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules in this file apply to `src/`.",
  devtools: [
    "The Patterns tool and prototypes render via `devtools/patterns/PatternSvg.vue`, which also supports opaque grounds and extra fade masks. Both share the generator in `brand-pattern.ts`.",
    "When a rule does not cover a devtools page, choose a sensible default and continue without modifying this file.",
  ],
};

/** When to use `BrandPattern`. */
export const WHEN_TO_USE: UsageRule[] = [
  {
    rule: "Render `BrandPattern` on screens with an approved `ui` use in `PATTERN_USE_GUIDE` (`brand.usage.ts`). Currently only `AuthShell` renders one, using `SIGN_IN_PATTERN`.",
    title: "In-app brand pattern",
  },
];

/** When to pick another component or omit a pattern. */
export const NOT_A_BRAND_PATTERN: UseInsteadRule[] = [
  { use: "BrandWordmark or BrandTapGlyph", when: "The screen needs the Splitz logo." },
  {
    use: "No pattern",
    when: "The surface is a list, form, sheet, or currency amount, or the screen already has a pattern. See `PATTERN_RULES` in `brand.usage.ts`.",
  },
];

/** How to configure and place `BrandPattern`. */
export const SETUP_RULES: UsageRule[] = [
  {
    rule: "Pass an `AppPattern` constant exported from `brand-pattern.ts`. Define new app presets there so `brand.usage.ts` and the UI read the same values.",
    title: "Pattern preset",
  },
  {
    rule: "Size and position the container from the parent (for example `absolute top-0 right-0 -z-10 h-1/3 w-1/2`). Shapes keep a fixed pixel size, so a larger box reveals more shapes instead of scaling them up.",
    title: "Container sizing",
  },
  {
    rule: "Place the pattern behind page content by giving the parent `isolate` and the pattern `-z-10`, keeping text and controls above it in the stacking order.",
    title: "Stacking order",
  },
];

/** When to use each fade mode. */
export const FADE_GUIDE: Record<AppPatternFade, UsageRule> = {
  corner: {
    rule: "Anchors the pattern to the top-right corner and fades it out toward the page content. Used by `AuthShell`.",
    title: "corner",
  },
  none: {
    rule: "Renders without a fade mask when the container has an explicit boundary, such as a group cover. Unused in the app right now.",
    title: "none",
  },
};

/** Accessibility properties built into `BrandPattern`. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: 'The wrapper sets `aria-hidden="true"` and `pointer-events: none`, so screen readers skip it and taps pass through.',
    title: "Decorative layer",
  },
  {
    text: "The pattern is static, so reduced-motion preferences require no change.",
    title: "No motion",
  },
];

/**
 * Unresolved decisions. Ask the user before relying on behavior affected by an open question, then move the decision
 * into the rules above and remove the question.
 */
export const OPEN_QUESTIONS: string[] = [];
