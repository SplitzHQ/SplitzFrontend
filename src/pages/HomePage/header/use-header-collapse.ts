import { unrefElement, useEventListener, useFocusWithin, useRafFn, useResizeObserver } from "@vueuse/core";
import { computed, onMounted, readonly, shallowRef, watch, type ComponentPublicInstance, type ShallowRef } from "vue";

import { motionSlow, prefersReducedMotion, scrollBehavior } from "@/libs/motion";
import { getPageScrollState } from "@/libs/page-transition";

import {
  clamp01,
  COLLAPSED_BUTTON_SIZE_PX,
  computeHeaderMorphFrame,
  PILL_SEAM_OVERLAP_PX,
  stepSpring,
  type HeaderMorphGeometry,
  type SpringState,
} from "./header-morph";

/** 95% spring response time (in seconds) smoothing discrete wheel ticks and flicks. */
const SPRING_SETTLE_SECONDS = 0.28;
/** Background opacity percentage of the frosted glass bar. */
const FROSTED_BG_OPACITY_PERCENT = 69;
/** Backdrop blur radius (in CSS pixels) of the frosted glass bar. */
const FROSTED_BLUR_PX = 18;
/** Bottom divider opacity as a percentage of `--base-border-quaternary`. */
const BOTTOM_BORDER_OPACITY_PERCENT = 50;
/** Vertical gradient distance (in CSS pixels) blending the opaque status-bar region into the frosted tint. */
const STATUS_BAR_FADE_HEIGHT_PX = 24;

/** Shared frosted glass surface tint used by the sticky top bar and resting search row. */
export const FROSTED_HEADER_BG = `color-mix(in oklab, var(--base-bg-secondary_alt) ${FROSTED_BG_OPACITY_PERCENT}%, transparent)`;

/** Minimal handle exposed by `BrandHomeLogo` for scroll-scrubbed morphing. */
export interface ScrubbableLogo {
  scrub: (progress: number) => void;
}

/** Template refs required by `useHeaderCollapse` to measure layout and apply imperative morph transforms. */
export interface HeaderCollapseRefs {
  headerRoot: Readonly<ShallowRef<HTMLElement | null>>;
  topBarElement: Readonly<ShallowRef<HTMLElement | null>>;
  searchRowElement: Readonly<ShallowRef<HTMLElement | null>>;
  morphOverlayElement: Readonly<ShallowRef<HTMLElement | null>>;
  collapsedSearchButton: Readonly<ShallowRef<ComponentPublicInstance | null>>;
  homeLogo: Readonly<ShallowRef<ScrubbableLogo | null>>;
}

/** Cached `[data-morph]` DOM elements inside the morph overlay so per-frame updates avoid repeated DOM queries. */
interface MorphPartElements {
  filter: HTMLElement | null;
  frame: HTMLElement | null;
  icon: HTMLElement | null;
  left: HTMLElement | null;
  mid: HTMLElement | null;
  right: HTMLElement | null;
  text: HTMLElement | null;
  tint: HTMLElement | null;
}

/** Effective spring settle duration in seconds (`0` when reduced motion is active). */
function getSpringSettleSeconds(): number {
  return prefersReducedMotion() ? 0 : SPRING_SETTLE_SECONDS * motionSlow();
}

/** Queries all `[data-morph]` child elements inside `overlay` once for reuse across animation frames. */
function queryMorphParts(overlay: HTMLElement): MorphPartElements {
  const part = (name: string) => overlay.querySelector<HTMLElement>(`[data-morph="${name}"]`);
  return {
    filter: part("filter"),
    frame: part("frame"),
    icon: part("icon"),
    left: part("left"),
    mid: part("mid"),
    right: part("right"),
    text: part("text"),
    tint: part("tint"),
  };
}

/** Applies a compositor-friendly `transform` (and optional `opacity`) directly to a morph part element. */
function applyPartStyle(element: HTMLElement | null, transform: string, opacity?: number): void {
  if (!element) return;
  element.style.transform = transform;
  if (opacity !== undefined) element.style.opacity = String(opacity);
}

/** Computes `element`'s layout offset relative to `ancestor` using `offsetLeft`/`offsetTop` (ignoring CSS transforms). */
function getOffsetWithinAncestor(element: HTMLElement, ancestor: HTMLElement): { left: number; top: number } {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = element;
  while (current && current !== ancestor) {
    left += current.offsetLeft;
    top += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }
  return { left, top };
}

/**
 * Drives the scroll-linked collapse animation for `HomeHeader`:
 * tracks page scroll, measures live search-bar geometry, integrates the critically damped spring,
 * and applies per-frame transforms directly to the morph overlay and `BrandHomeLogo`.
 */
export function useHeaderCollapse(refs: HeaderCollapseRefs) {
  const { collapsedSearchButton, headerRoot, homeLogo, morphOverlayElement, searchRowElement, topBarElement } = refs;

  let scrollTop = 0;
  let searchRowHeight = 0;
  let collapseProgress = 0;
  let lastRenderedProgress = 0;
  let cachedOverlay: HTMLElement | null = null;
  let morphParts: MorphPartElements | null = null;

  /**
   * Keeps the search field expanded while focus sits inside `searchRowElement` so mobile virtual-keyboard scrolling
   * cannot collapse the input while the user is typing.
   */
  const { focused: isSearchFocused } = useFocusWithin(searchRowElement);

  /** Toggles only at the `0` boundary so Vue does not re-render on every scroll frame. */
  const isMorphStarted = shallowRef(false);
  /** `true` once the search bar has fully collapsed into the top-bar search icon button. */
  const isCollapsedIconVisible = shallowRef(false);
  /** `true` once page content scrolls beneath the collapsed bar, revealing its bottom hairline border. */
  const showBottomDivider = shallowRef(false);

  const geometry = shallowRef<HeaderMorphGeometry>({
    fieldHeight: COLLAPSED_BUTTON_SIZE_PX,
    fieldLeft: 16,
    fieldTop: 0,
    fieldWidth: 0,
    filterOffsetFromRight: 36,
    filterOffsetTop: 4,
    magnifierOffsetLeft: 10,
    magnifierOffsetTop: 10,
    placeholderOffsetLeft: 38,
    placeholderOffsetTop: 10,
    searchRowBottomOffset: 56,
    targetButtonLeft: 0,
    targetButtonTop: 0,
    topBarHeight: 0,
  });

  /** Returns the scroll-driven target progress (`0..1`), pinned to `0` while search holds focus. */
  function getTargetCollapseProgress(): number {
    if (isSearchFocused.value || searchRowHeight <= 0) return 0;
    return clamp01(scrollTop / searchRowHeight);
  }

  /** Syncs coarse boolean refs from `collapseProgress` and `scrollTop` without triggering per-frame re-renders. */
  function syncBoundaryFlags(): void {
    isMorphStarted.value = collapseProgress > 0;
    isCollapsedIconVisible.value = collapseProgress >= 1;
    showBottomDivider.value = searchRowHeight > 0 && scrollTop > searchRowHeight;
  }

  /** Measures the live search bar, search row, and target collapsed icon button bounds. */
  function measureLayoutGeometry(): void {
    const topBar = topBarElement.value;
    const searchRow = searchRowElement.value;
    const searchLabel = searchRow?.querySelector("label");
    const targetButton = unrefElement(collapsedSearchButton);
    if (!topBar || !searchRow || !searchLabel || !(targetButton instanceof HTMLElement)) return;

    searchRowHeight = searchRow.offsetHeight;
    const topBarRect = topBar.getBoundingClientRect();
    const fieldRect = searchLabel.getBoundingClientRect();
    const magnifierRect = searchLabel.querySelector("svg")?.getBoundingClientRect();
    const inputRect = searchLabel.querySelector("input")?.getBoundingClientRect();
    const filterButtonRect = searchLabel.parentElement?.querySelector("label ~ div button")?.getBoundingClientRect();
    const targetButtonOffset = getOffsetWithinAncestor(targetButton, topBar);
    const previous = geometry.value;

    geometry.value = {
      fieldHeight: fieldRect.height,
      fieldLeft: fieldRect.left - topBarRect.left,
      fieldTop: fieldRect.top - topBarRect.top + getPageScrollState(headerRoot.value).scrollTop,
      fieldWidth: fieldRect.width,
      filterOffsetFromRight: filterButtonRect
        ? fieldRect.right - filterButtonRect.left
        : previous.filterOffsetFromRight,
      filterOffsetTop: filterButtonRect ? filterButtonRect.top - fieldRect.top : previous.filterOffsetTop,
      magnifierOffsetLeft: magnifierRect ? magnifierRect.left - fieldRect.left : previous.magnifierOffsetLeft,
      magnifierOffsetTop: magnifierRect ? magnifierRect.top - fieldRect.top : previous.magnifierOffsetTop,
      placeholderOffsetLeft: inputRect ? inputRect.left - fieldRect.left : previous.placeholderOffsetLeft,
      placeholderOffsetTop: inputRect
        ? inputRect.top - fieldRect.top + (inputRect.height - 20) / 2
        : previous.placeholderOffsetTop,
      searchRowBottomOffset: searchRow.getBoundingClientRect().bottom - fieldRect.top,
      targetButtonLeft: targetButtonOffset.left,
      targetButtonTop: targetButtonOffset.top,
      topBarHeight: topBar.offsetHeight,
    };
    syncBoundaryFlags();
  }

  /**
   * Applies per-frame `transform` and `opacity` styles directly to the morph overlay, backdrop, and `BrandHomeLogo`,
   * avoiding Vue template re-renders and layout recalculations during scroll.
   */
  function renderMorphFrame(): void {
    const overlay = morphOverlayElement.value;
    const topBar = topBarElement.value;
    if (!overlay || !topBar) return;

    if (overlay !== cachedOverlay) {
      cachedOverlay = overlay;
      morphParts = queryMorphParts(overlay);
    }

    const currentProgress = collapseProgress;
    homeLogo.value?.scrub(currentProgress);

    // Refresh measurements right as collapse begins so the morph overlay aligns with the live field.
    if (currentProgress > 0 && lastRenderedProgress <= 0) measureLayoutGeometry();
    lastRenderedProgress = currentProgress;

    const currentGeometry = geometry.value;
    const frame = computeHeaderMorphFrame(currentGeometry, currentProgress, scrollTop);
    const pillScale = frame.height / currentGeometry.fieldHeight;
    const endCapWidth = frame.height / 2;
    const middleSpanWidth = Math.max(0, frame.right - frame.left - frame.height) + 2 * PILL_SEAM_OVERLAP_PX;
    const parts = morphParts!;

    applyPartStyle(parts.left, `translate(${frame.left}px, ${frame.top}px) scale(${pillScale})`);
    applyPartStyle(
      parts.mid,
      `translate(${frame.left + endCapWidth - PILL_SEAM_OVERLAP_PX}px, ${frame.top}px) scale(${middleSpanWidth}, ${pillScale})`
    );
    applyPartStyle(parts.right, `translate(${frame.right - endCapWidth}px, ${frame.top}px) scale(${pillScale})`);
    applyPartStyle(
      parts.icon,
      `translate(${frame.left + frame.magnifierOffsetLeft}px, ${frame.top + frame.magnifierOffsetTop}px)`
    );
    applyPartStyle(
      parts.text,
      `translate(${frame.left + currentGeometry.placeholderOffsetLeft}px, ${frame.top + currentGeometry.placeholderOffsetTop}px)`,
      frame.contentOpacity
    );
    applyPartStyle(
      parts.filter,
      `translate(${frame.right - currentGeometry.filterOffsetFromRight}px, ${frame.top + currentGeometry.filterOffsetTop}px)`,
      frame.contentOpacity
    );

    if (parts.frame) parts.frame.style.opacity = String(frame.outlineOpacity);
    if (parts.tint) parts.tint.style.opacity = String(frame.brandIconOpacity);
    topBar.style.setProperty("--bar-extend", `${frame.barExtensionPx}px`);
  }

  /** Updates `collapseProgress`, coarse boundary flags, and DOM transforms in one synchronous pass. */
  function commitProgress(nextProgress: number): void {
    collapseProgress = clamp01(nextProgress);
    syncBoundaryFlags();
    renderMorphFrame();
  }

  const spring: SpringState = { value: 0, velocity: 0 };

  const {
    isActive: isSpringActive,
    pause: pauseSpring,
    resume: resumeSpring,
  } = useRafFn(
    ({ delta }) => {
      const isSettled = stepSpring(spring, getTargetCollapseProgress(), delta / 1000, getSpringSettleSeconds());
      commitProgress(spring.value);
      if (isSettled) pauseSpring();
    },
    { immediate: false }
  );

  /** Reads scroll position and drives `collapseProgress`, snapping during route transitions or reduced motion. */
  function syncWithScroll(): void {
    const { isPinned, scrollTop: currentScrollTop } = getPageScrollState(headerRoot.value);
    scrollTop = currentScrollTop;
    const target = getTargetCollapseProgress();
    if (isPinned || getSpringSettleSeconds() <= 0) {
      pauseSpring();
      stepSpring(spring, target, 0, 0);
      commitProgress(spring.value);
      return;
    }
    syncBoundaryFlags();
    if (!isSpringActive.value && (spring.value !== target || spring.velocity !== 0)) {
      resumeSpring();
    }
  }

  // Re-measure whenever safe-area insets or font metrics resize the header rows after first paint.
  useResizeObserver([topBarElement, searchRowElement], () => {
    measureLayoutGeometry();
    renderMorphFrame();
  });

  watch(isSearchFocused, syncWithScroll);

  // Capture phase receives scroll events from pinned `.page` containers during route transitions (scroll does not bubble).
  useEventListener("scroll", syncWithScroll, { capture: true, passive: true });

  onMounted(() => {
    measureLayoutGeometry();
    syncWithScroll();
    renderMorphFrame();
  });

  /** Resting dimensions of each semicircular pill end-cap. */
  const pillEndCapSizeStyle = computed(() => ({
    height: `${geometry.value.fieldHeight}px`,
    width: `${geometry.value.fieldHeight / 2}px`,
  }));

  /** Headroom above the viewport so the frosted backdrop extends downward via `translateY(--bar-extend)` without resizing. */
  const maxBarExtensionPx = computed(() =>
    Math.max(0, geometry.value.fieldTop + geometry.value.searchRowBottomOffset - geometry.value.topBarHeight)
  );

  /**
   * Styles for the fixed-height frosted backdrop layer. Kept opaque across `--safe-area-top` so scrolling content
   * stays hidden behind OS status-bar icons, then feathered into `FROSTED_HEADER_BG` over `STATUS_BAR_FADE_HEIGHT_PX`.
   */
  const frostedBarStyle = computed(() => {
    const viewportTopOffset = "(var(--bar-extend-max) - var(--bar-extend, 0px))";
    const opaqueSurface = "var(--base-bg-secondary_alt)";
    const fadeStart = `calc(${viewportTopOffset} + var(--safe-area-top, 0px))`;
    const fadeEnd = `calc(${viewportTopOffset} + var(--safe-area-top, 0px) + ${STATUS_BAR_FADE_HEIGHT_PX}px)`;
    return {
      WebkitBackdropFilter: `blur(${FROSTED_BLUR_PX}px)`,
      backdropFilter: `blur(${FROSTED_BLUR_PX}px)`,
      backgroundColor: FROSTED_HEADER_BG,
      backgroundImage: `linear-gradient(to bottom, ${opaqueSurface} 0, ${opaqueSurface} ${fadeStart}, transparent ${fadeEnd})`,
      borderBottomColor: showBottomDivider.value
        ? `color-mix(in oklab, var(--base-border-quaternary) ${BOTTOM_BORDER_OPACITY_PERCENT}%, transparent)`
        : "transparent",
      top: "calc(-1 * var(--bar-extend-max))",
      transform: "translateY(var(--bar-extend, 0px))",
    };
  });

  /** Focuses the search input and scrolls back to the top of the page when the collapsed search icon is tapped. */
  function expandAndFocusSearch(): void {
    searchRowElement.value?.querySelector("input")?.focus({ preventScroll: true });
    window.scrollTo({ behavior: scrollBehavior(), top: 0 });
  }

  return {
    expandAndFocusSearch,
    frostedBarStyle,
    isCollapsedIconVisible: readonly(isCollapsedIconVisible),
    isMorphStarted: readonly(isMorphStarted),
    maxBarExtensionPx,
    pillEndCapSizeStyle,
  };
}
