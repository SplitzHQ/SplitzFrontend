/**
 * Usage rules for `SelectableRow`.
 * The design-system page renders these rules, and agents read them through the `spz-component-use` skill.
 * App code does not import this file, so it stays out of the app bundle.
 */
import type { AccessibilityNote, RuleScope, UsageRule, UseInsteadRule } from "../usage-rules";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules in this file apply to `src/`.",
  devtools: [
    "Apply the usage and accessibility rules when building devtools demos.",
    "When a rule does not cover a devtools case, pick an option and continue. Do not stop to ask or record devtools-only choices here.",
  ],
};

/** When to use `SelectableRow`. */
export const WHEN_TO_USE: UsageRule[] = [
  {
    rule: "Use `SelectableRow` when the user picks one or more items from a list and confirms the selection with a separate button. `SelectPeoplePage`, `InviteFriendsSheet`, and `SelectTransactionsPage` use it.",
    title: "Multi-select lists",
  },
];

/** When to use another component instead. */
export const NOT_A_SELECTABLE_ROW: UseInsteadRule[] = [
  {
    use: "A button with `LIST_ROW_CLASS` from `list-row.ts`",
    when: "Tapping the row opens another page or step, such as a group row on `SelectPeoplePage`. Those rows have no selected state.",
  },
  { use: "SSegmentControl", when: "The user picks a single option from a short inline list." },
  { use: "SSwitch", when: "The row toggles a single on/off setting right away." },
];

/** Layout and visual state rules for `SelectableRow`. */
export const LAYOUT_RULES: UsageRule[] = [
  {
    rule: "Built on `LIST_ROW_CLASS`, so hover fill, press scale, and focus ring match other list rows. Place `ListRowContent` or `TransactionItemContent` in the default slot, and follow the horizontal clearance rules in `list-row.usage.ts` (`Sheet` already provides that padding).",
    title: "Shared row wrapper",
  },
  {
    rule: "Selected rows use `base-bg-brand-subtle`, the same tint as a selected tag. Hover and pressed states use `base-bg-brand_hover` and `base-bg-brand_pressed`. The row has no border and keeps its layout steady when toggled.",
    title: "Selected fill",
  },
  {
    rule: "Give primary row text `text-base-text-primary` (which `ListRowContent` applies to `#title` automatically). When selected, `SelectableRow` overrides `--base-text-primary` to `--base-text-brand`, so child content recolors without an extra prop. Subtitles and directional transaction amounts keep their own colors.",
    title: "Primary text color",
  },
  {
    rule: "The row renders the trailing check mark itself: a filled `PhCheckCircle` in `base-fg-brand` when selected, and an outline `PhCircle` in `base-text-quaternary` when unselected. Do not add a second check mark or switch it to green, because green indicates money owed to the user.",
    title: "Check mark",
  },
  {
    rule: "Stack rows in a flex column with `gap-1` so adjacent selected rows stay visually distinct. Do not wrap them in a filled card or place dividers between rows.",
    title: "List spacing",
  },
  {
    rule: 'Pass `disabled` when an item cannot be picked, and explain why inside the row (such as "Invited"). Disabled rows dim and ignore taps.',
    title: "Disabled state",
  },
];

/** Accessibility behavior built into `SelectableRow` and required from callers. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: 'Renders as a native `<button>` with `aria-pressed`, so screen readers announce the toggle state. The check mark sits inside an `aria-hidden="true"` wrapper.',
    title: "Selected state",
  },
  {
    text: "The visible row text supplies the button's accessible name. Do not add an `aria-label`.",
    title: "Accessible name",
  },
  {
    text: "Selection uses both a background tint and a filled check mark, so color is never the only cue. Brand text on the selected fill reaches about 5.4:1 contrast in light mode and 6.7:1 in dark mode.",
    title: "Color and contrast",
  },
  {
    text: "Uses an inset focus ring (`focus-visible:-outline-offset-2`) so clipping scroll containers do not cut it off. The ring appears only for keyboard focus.",
    title: "Focus ring",
  },
  {
    text: "Background and icon opacity transitions reference motion tokens, so reduced-motion settings make state changes instant.",
    title: "Reduced motion",
  },
];

/**
 * Unresolved design decisions. Ask the user before relying on behavior covered here.
 * Remove an item once decided and record the decision in the rules above.
 */
export const OPEN_QUESTIONS: string[] = [];
