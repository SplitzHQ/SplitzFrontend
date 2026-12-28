/** Supported sizes for `FilterPill`. */
export const FILTER_PILL_SIZES = ["sm", "md"] as const;
export type FilterPillSize = (typeof FILTER_PILL_SIZES)[number];

/**
 * Shared border, background, and text classes for idle and selected filter controls.
 * Controls that match the pill states, such as the filter tiles in `HomeFilterSheet`, import this map directly.
 * See `STATE_RULES` in `filter-pill.usage.ts`.
 */
export const FILTER_PILL_STATE_CLASS: Record<"idle" | "selected", string> = {
  idle: "border-base-border-secondary bg-transparent text-base-text-secondary hover:bg-base-bg-neutral active:bg-base-bg-neutral_hover",
  selected:
    "border-transparent bg-core-alpha-brand-20 text-base-text-primary hover:bg-core-alpha-brand-30 active:bg-core-alpha-brand-40",
};
