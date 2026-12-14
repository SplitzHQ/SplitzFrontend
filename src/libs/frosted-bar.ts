import type { CSSProperties } from "vue";

/**
 * Shared style helpers for frosted top bars (`HomeHeader` and `HeaderMobileSecondary`).
 * Content scrolls behind a translucent blurred bar. The status-bar inset stays opaque so page
 * content never shows behind system icons, then fades into the frosted tint below it. A faint
 * bottom divider appears while content sits underneath the bar.
 */

/** Background opacity of the frosted surface, as a percentage. */
const FROSTED_BG_OPACITY_PERCENT = 69;
/** Backdrop blur radius behind the bar, in pixels. */
const FROSTED_BLUR_PX = 18;
/** Bottom divider opacity as a percentage of `--base-border-quaternary`. */
const BOTTOM_DIVIDER_OPACITY_PERCENT = 50;
/** Vertical distance over which the opaque status-bar region blends into the frosted surface, in pixels. */
const STATUS_BAR_FADE_HEIGHT_PX = 24;

/** Returns the translucent frosted form of a CSS color, such as `var(--base-bg-primary)`. */
export function frostedColor(color: string): string {
  return `color-mix(in oklab, ${color} ${FROSTED_BG_OPACITY_PERCENT}%, transparent)`;
}

/** Input options for `frostedBarStyle`. */
export interface FrostedBarOptions {
  /** Opaque surface color matching the page background beneath the bar. */
  color: string;
  /** Shows the faint bottom divider when `true` (content is scrolled under the bar). */
  edge: boolean;
  /**
   * Distance from the top of the backdrop layer to the top of the viewport, as a CSS length expression.
   * Set this when the layer starts above the viewport so the status-bar fade still begins under `--safe-area-top`.
   */
  screenTop?: string;
}

/** Returns inline styles for the backdrop layer of a frosted bar. The element itself supplies the 1px bottom border. */
export function frostedBarStyle({ color, edge, screenTop = "0px" }: FrostedBarOptions): CSSProperties {
  const fadeStart = `calc(${screenTop} + var(--safe-area-top, 0px))`;
  const fadeEnd = `calc(${screenTop} + var(--safe-area-top, 0px) + ${STATUS_BAR_FADE_HEIGHT_PX}px)`;

  return {
    WebkitBackdropFilter: `blur(${FROSTED_BLUR_PX}px)`,
    backdropFilter: `blur(${FROSTED_BLUR_PX}px)`,
    backgroundColor: frostedColor(color),
    backgroundImage: `linear-gradient(to bottom, ${color} 0, ${color} ${fadeStart}, transparent ${fadeEnd})`,
    borderBottomColor: edge
      ? `color-mix(in oklab, var(--base-border-quaternary) ${BOTTOM_DIVIDER_OPACITY_PERCENT}%, transparent)`
      : "transparent",
  };
}
