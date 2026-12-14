/**
 * Usage rules for `ListRowContent`, `AmountChip`, `LIST_ROW_CLASS`, and `LIST_ROW_TEXT`.
 * This file is the single source of truth for list row rules. App code never imports it.
 */
import type { AccessibilityNote, RuleScope, UsageRule } from "../usage-rules";
import type { LIST_ROW_TEXT } from "./list-row";

/** Public parts exported from the `ListRow` folder. */
export type ListRowPart = "ListRowContent" | "AmountChip" | "LIST_ROW_CLASS" | "LIST_ROW_TEXT";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules in this file apply to `src/`.",
  devtools: [
    "These rules apply: the text levels, the amount chip, and the accessibility notes.",
    "When a rule does not decide a devtools case, choose and continue. Do not stop to ask, and do not add the choice to this file.",
  ],
};

/** When to pick each export from `ListRow/`. */
export const COMPONENT_RULES: Record<ListRowPart, UsageRule> = {
  AmountChip: {
    rule: "Use for every directional amount in a list row or balance card (money owed to the user or owed by the user). Do not use it for unsigned totals without a direction, such as the full cost of an expense.",
    title: "Directional amount",
  },
  LIST_ROW_CLASS: {
    rule: "Apply to any interactive link or button representing a list row. Provides the hover and pressed fills, press scale motion, and focus ring.",
    title: "Interactive row wrapper",
  },
  LIST_ROW_TEXT: {
    rule: "Use for text in rows that do not mount `ListRowContent` (person rows, split rows, notification rows, balance card lines). Do not hand-write font size, weight, or color classes for row text.",
    title: "Shared row text levels",
  },
  ListRowContent: {
    rule: "Use for rows that open a page or select an item with a leading tile or avatar, a title, and supporting lines. Used by `TransactionItemContent` and `HomePage` group rows.",
    title: "Standard row content",
  },
};

/**
 * Shared text levels. Using `Record` causes type-checking to fail if a new key is added to `LIST_ROW_TEXT`
 * without a matching rule.
 */
export const TEXT_LEVELS: Record<keyof typeof LIST_ROW_TEXT, UsageRule> = {
  direction: {
    rule: 'Direction text next to an `AmountChip` (such as "You owe" or "Alice owes you"). Uses the same size and weight as the chip so side-by-side text stays aligned.',
    title: "Direction",
  },
  subtitle: {
    rule: "Supporting lines under the title: payer summary, group members, status hints such as Invited, notification body and time, or settled state.",
    title: "Subtitle",
  },
  title: {
    rule: "Primary name of any list row, including person rows and unread notifications.",
    title: "Title",
  },
  titleQuiet: {
    rule: "Lower-emphasis row name for secondary items, such as a read notification in `NotificationItem`.",
    title: "Quiet title",
  },
};

/** Sizing rules for leading tiles and avatars. */
export const LEADING_RULES: UsageRule[] = [
  {
    rule: "Rows that open a page use a 48px leading visual: a transaction tile, an invoice tile, an `sm` group avatar, or the Create group tile.",
    title: "Navigation rows",
  },
  {
    rule: "Person rows, split rows, and notification rows use a 40px leading visual: an `xs` avatar or a matching icon tile (people picker, invite sheet, Paid by sheet, TransactionDetailPage split rows, NotificationItem).",
    title: "Person and notification rows",
  },
];

/** Placement and formatting rules for directional amounts. */
export const AMOUNT_RULES: UsageRule[] = [
  {
    rule: "Group rows place the direction label and chips on lines beneath the name, wrapping multiple currency chips after the label.",
    title: "Under the name",
  },
  {
    rule: "Balance card member lines place an `xxs` avatar, the direction label (with the member name in `base-text-primary`), and an `AmountChip` on one line so amounts align on the right. Long names truncate before the chip.",
    title: "Balance card line",
  },
  {
    rule: "Transaction rows and split rows stack the direction label above the `AmountChip` at the end of the row.",
    title: "At the end of the row",
  },
  {
    rule: "Display the absolute value inside `AmountChip`. The adjacent direction label conveys the sign.",
    title: "No sign",
  },
  {
    rule: "Pass `amount` and `currency` props for static values, or place `HomeAmount` in the default slot when digits animate.",
    title: "Content",
  },
];

/** Layout and container rules for list rows. */
export const LAYOUT_RULES: UsageRule[] = [
  {
    rule: "`ListRowContent` and `TransactionItemContent` render as fragments without an outer flex wrapper. Place them inside a link or button using `LIST_ROW_CLASS`.",
    title: "Parent owns the row",
  },
  {
    rule: "`LIST_ROW_CLASS` includes the focus ring without an offset. Add `focus-visible:outline-offset-2` when side padding surrounds the row, or `focus-visible:-outline-offset-2` when the row touches the edge of a clipping scroll area.",
    title: "Focus ring",
  },
  {
    rule: "`LIST_ROW_CLASS` uses `-mx-2 px-2` so hover and pressed fills (`comp-row-bg-hover` and `comp-row-bg-pressed`) extend 8px past aligned content without shifting it, and scales down slightly on press unless reduced motion is active. Do not add `w-full` (it prevents the right negative margin from extending). Give clipping scroll areas `-mx-2 px-2` so fills are not cut off.",
    title: "Hover and pressed fill",
  },
  {
    rule: "Stack a date label or section heading above a group of rows using `flex flex-col gap-1`, as in `TransactionList` and `InvoiceDetailPage`.",
    title: "Groups",
  },
];

/** Accessibility guarantees built into the list row primitives. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: "Color is never the only signal of debt direction. Every `AmountChip` pairs with a visible direction label so users who do not rely on color get the same meaning.",
    title: "Direction",
  },
  {
    text: "Keep the visible row text as the link name in reading order. Do not add an `aria-label` that overrides it or breaks voice-control matching.",
    title: "Name",
  },
];

/** Unresolved questions that require user confirmation before relying on them. */
export const OPEN_QUESTIONS: string[] = [];
