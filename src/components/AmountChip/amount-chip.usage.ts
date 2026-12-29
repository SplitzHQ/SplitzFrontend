/** Usage rules for amounts that show who owes whom. */
import type { AccessibilityNote, RuleScope, UsageRule } from "../usage-rules";
import type { AmountChipProps } from "./AmountChip.vue";

/** Where these rules apply. */
export const RULE_SCOPE: RuleScope = {
  app: "All rules apply to `src/`.",
  devtools: ["All rules apply to `devtools/`."],
};

/** When to use the chip. */
export const COMPONENT_RULES = {
  AmountChip: {
    rule: "Use for every directional amount in a list row or balance card (money owed to the user or owed by the user). Do not use it for unsigned totals without a direction, such as the full cost of an expense.",
    title: "Directional amount",
  },
};

/** Choose the tone from the current user's perspective. */
export const TONE_RULES: Record<AmountChipProps["tone"], UsageRule> = {
  owed: { rule: "Someone owes the user money.", title: "Owed to you" },
  owes: { rule: "The user owes someone money.", title: "You owe" },
};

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

/** Explain the direction without relying on color. */
export const ACCESSIBILITY_NOTES: AccessibilityNote[] = [
  {
    text: "Color is never the only signal of debt direction. Every `AmountChip` pairs with a visible direction label so users who do not rely on color get the same meaning.",
    title: "Direction",
  },
];

/** Questions that need a decision. */
export const OPEN_QUESTIONS: string[] = [];
