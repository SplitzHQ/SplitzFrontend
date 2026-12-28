/**
 * Component usage rules for `BrandBackdrop`.
 * Brand-wide rules for where patterns may appear, presets, and opacity limits live in
 * `src/components/BrandWordmark/brand.usage.ts`.
 * App code never imports this file so usage documentation stays out of the bundle.
 */
import type { AccessibilityNote, RuleScope, UsageRule, UseInsteadRule } from "../usage-rules";
import type { BackdropFade } from "./brand-backdrop";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules in this file apply to `src/`.",
  devtools: [
    "The Patterns tool and prototypes render via `devtools/patterns/PatternSvg.vue` and `devtools/patterns/brand-pattern.ts`, which also support opaque grounds and extra fade masks.",
    "When a rule does not cover a devtools page, choose a sensible default and continue without modifying this file.",
  ],
};

/** When to use `BrandBackdrop`. */
export const WHEN_TO_USE: UsageRule[] = [
  {
    rule: "Render `BrandBackdrop` on screens with an approved `ui` use in `PATTERN_USE_GUIDE` (`brand.usage.ts`). Currently only `AuthShell` renders one, using `SIGN_IN_BACKDROP`.",
    title: "In-app brand backdrop",
  },
];

/** When to pick another component or omit a backdrop. */
export const NOT_A_BRAND_BACKDROP: UseInsteadRule[] = [
  { use: "BrandWordmark or BrandTapGlyph", when: "The screen needs the Splitz logo." },
  {
    use: "No backdrop",
    when: "The surface is a list, form, sheet, or currency amount, or the screen already has a backdrop. See `PATTERN_RULES` in `brand.usage.ts`.",
  },
];

/** How to configure and place `BrandBackdrop`. */
export const SETUP_RULES: UsageRule[] = [
  {
    rule: "Pass a `BackdropConfig` constant exported from `brand-backdrop.ts`. Define new app presets there so `brand.usage.ts` and the UI read the same values.",
    title: "Backdrop preset",
  },
  {
    rule: "Size and position the container from the parent (for example `absolute top-0 right-0 -z-10 h-1/3 w-1/2`). Shapes keep a fixed pixel size, so a larger box reveals more shapes instead of scaling them up.",
    title: "Container sizing",
  },
  {
    rule: "Place the backdrop behind page content by giving the parent `isolate` and the backdrop `-z-10`, keeping text and controls above it in the stacking order.",
    title: "Stacking order",
  },
];

/** When to use each fade mode. */
export const FADE_GUIDE: Record<BackdropFade, UsageRule> = {
  corner: {
    rule: "Anchors the backdrop to the top-right corner and fades it out toward the page content. Used by `AuthShell`.",
    title: "corner",
  },
  none: {
    rule: "Renders without a fade mask when the container has an explicit boundary, such as a group cover. Unused in the app right now.",
    title: "none",
  },
};

/** Accessibility properties built into `BrandBackdrop`. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: 'The wrapper sets `aria-hidden="true"` and `pointer-events: none`, so screen readers skip it and taps pass through.',
    title: "Decorative layer",
  },
  {
    text: "The backdrop is static, so reduced-motion preferences require no change.",
    title: "No motion",
  },
];

/**
 * Unresolved decisions. Ask the user before relying on behavior affected by an open question, then move the decision
 * into the rules above and remove the question.
 */
export const OPEN_QUESTIONS: string[] = [];
