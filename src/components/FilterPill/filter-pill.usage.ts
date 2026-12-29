/**
 * Usage rules for `FilterPill`.
 * The design-system page renders these rules, and agents read them through the `spz-component-use` skill.
 * App code does not import this file, so it stays out of the app bundle.
 */
import type { AccessibilityNote, RuleScope, UsageRule, UseInsteadRule } from "../usage-rules";
import type { FilterPillSize } from "./filter-pill";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules in this file apply to `src/`.",
  devtools: [
    "Design-system pages and prototypes may show sample data in `FilterPill`.",
    "When a rule does not decide a devtools pill, choose and continue. Do not stop to ask, and do not add that choice to this file.",
  ],
};

/** When to use `FilterPill`. */
export const WHEN_TO_USE: UsageRule[] = [
  {
    rule: "Use a row of `sm` pills above a list to show active filter and sort state. Each pill represents one kind of option, shows its current value, ends with a caret, and opens a sheet for that option only. `HomePage` shows the row only while a filter is active.",
    title: "Active conditions above a list",
  },
  {
    rule: "Inside a filter sheet, render sort options as a radio group of `md` pills without carets. Selecting an option updates the list immediately.",
    title: "Choices in a sheet",
  },
  {
    rule: "Do not add a remove icon (`×`) inside a pill. Put the Clear action in the sheet header or in the empty state of the list.",
    title: "No remove icon",
  },
];

/** When to use another component instead. */
export const NOT_A_PILL: UseInsteadRule[] = [
  { use: "SSegmentControl", when: "Two to four views of the same content, with one always selected and no sheet." },
  { use: "SButton", when: "The control runs an action and does not show a selected value." },
  { use: "InvoiceStatusPill", when: "The pill displays a read-only status that the user cannot press." },
];

/** When to use each size. */
export const SIZE_GUIDE: Record<FilterPillSize, UsageRule> = {
  md: {
    rule: "Use for options inside a sheet. Wrap pills across lines with a gap.",
    title: "md",
  },
  sm: {
    rule: "Use in a row above a list. Set `caret` because tapping opens a sheet.",
    title: "sm",
  },
};

/** How idle and selected states look. */
export const STATE_RULES: UsageRule[] = [
  {
    rule: "Idle pills have a 1px `base-border-secondary` border, no background fill, and `base-text-secondary` text.",
    title: "Idle",
  },
  {
    rule: "Selected pills use the `core-alpha-brand-20` secondary button fill and `base-text-primary` text. The home search filter button uses the same secondary fill while a filter is active (see `BUTTON_RULES` in `header.usage.ts`).",
    title: "Selected",
  },
  {
    rule: "On a page, set `selected` only when the value differs from the default. Sort order is a saved device preference, so the sort pill on `HomePage` stays unselected.",
    title: "Selected on a page",
  },
  {
    rule: "Controls that share the pill states, such as the filter tiles in `HomeFilterSheet`, must import `FILTER_PILL_STATE_CLASS` from `filter-pill.ts` instead of duplicating the classes.",
    title: "Shared state classes",
  },
];

/** Accessibility behavior built into `FilterPill` and required from callers. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: "Both sizes provide a 44px vertical tap target. The `sm` pill is 32px tall, so a pseudo-element extends the hit area above and below it.",
    title: "Tap area",
  },
  {
    text: 'Set `aria-haspopup="dialog"` on a pill that opens a sheet. Include the current value in its text or `aria-label` so screen readers announce it.',
    title: "Pill on a page",
  },
  {
    text: 'Inside a sheet, wrap the pills in a container with `role="radiogroup"` and an `aria-label`, and give each pill `role="radio"` and `aria-checked`.',
    title: "Pill in a sheet",
  },
  {
    text: "Press scale and color transitions use motion tokens, so reduced-motion settings disable them automatically.",
    title: "Reduced motion",
  },
];

/**
 * Unresolved design decisions. Ask the user before relying on behavior covered here.
 * Remove an item once decided and record the decision in the rules above.
 */
export const OPEN_QUESTIONS: string[] = [
  "Should pills inside a sheet support arrow-key navigation like a native radio group? Right now they are buttons navigated with Tab.",
];
