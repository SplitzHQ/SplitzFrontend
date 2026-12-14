/**
 * Shared Tailwind classes for interactive list rows (links or buttons) holding `ListRowContent` or
 * `TransactionItemContent`.
 * Negative horizontal margins (`-mx-2 px-2`) extend the hover and pressed fill 8px past aligned content
 * on both sides, so parent containers must leave horizontal clearance (see `list-row.usage.ts`).
 * Pressing scales the row to 98% (`container` duration with `standard` easing on press-in, `sheet`
 * duration and easing on release, matching `SSegmentControl`) while keeping `hover-in` timing on
 * background color. Scaling turns off under reduced motion. Callers add `focus-visible:outline-offset-*`
 * to match their scroll container.
 */
export const LIST_ROW_CLASS = [
  "-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2 touch-manipulation",
  "[transition:background-color_var(--motion-duration-hover-in)_var(--motion-easing-standard),scale_var(--motion-duration-sheet)_var(--motion-easing-sheet)]",
  "active:[transition:background-color_var(--motion-duration-hover-in)_var(--motion-easing-standard),scale_var(--motion-duration-container)_var(--motion-easing-standard)]",
  "hover:bg-comp-row-bg-hover active:bg-comp-row-bg-pressed active:scale-98",
  "motion-reduce:active:scale-100 [:root[data-reduce-motion]_&]:active:scale-100",
  "focus-visible:outline-2 focus-visible:outline-base-border-brand-solid",
].join(" ");

/**
 * Shared text levels for every list row in the app. Rows that do not mount `ListRowContent`
 * (person rows, split rows, notification rows, balance card lines) import their text classes here.
 * See `list-row.usage.ts`.
 */
export const LIST_ROW_TEXT = {
  /** Direction label next to an `AmountChip` (such as "You owe"). Matches the chip size and weight. */
  direction: "text-sm font-medium text-base-text-quaternary",
  /** Supporting line under the title: payer, hint, notification body, or timestamp. */
  subtitle: "text-sm text-base-text-quaternary",
  /** Primary row title. */
  title: "text-base font-semibold text-base-text-primary",
  /** Quieter title for lower-priority rows, such as a read notification. */
  titleQuiet: "text-base font-medium text-base-text-secondary",
} as const;
