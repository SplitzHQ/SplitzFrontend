import { shallowRef, type ShallowRef, type TransitionProps } from "vue";
import type { Router } from "vue-router";

/**
 * iOS-style slide transitions between full-screen routes.
 * Forward navigation slides the incoming page in from the right while shifting the outgoing page 30% left; back
 * navigation plays the reverse. Matching CSS classes live in `App.vue`.
 *
 * Because `window` holds only one scroll offset at a time, the transition hooks pin both `.page` wrappers as
 * viewport-sized `position: fixed` layers during the slide. The outgoing page keeps the user's current scroll position,
 * and the incoming page starts at `0` when moving forward or at its saved history offset when moving back. Fixed
 * descendants (such as floating action buttons) stay anchored to their page because the transformed `.page` wrapper is
 * their containing block. When the enter transition finishes, the incoming page returns to normal document flow and
 * `window` scrolls to match it.
 */

/** Navigation direction used to pick the `<Transition>` name (`page-forward` or `page-back`). */
export type PageDirection = "forward" | "back";

/** Scroll state of a page, accounting for pinned layers during an active route transition. */
export interface PageScrollState {
  /** `true` while the enclosing `.page` wrapper is pinned as `position: fixed` mid-transition. */
  isPinned: boolean;
  /** Effective vertical scroll offset in pixels. */
  scrollTop: number;
}

/** Return value of `usePageTransition`. */
export interface UsePageTransitionReturn {
  /** Current navigation direction, used to pick the `page-forward` or `page-back` transition. */
  direction: ShallowRef<PageDirection>;
  /** Lifecycle hooks to bind onto `<Transition>` with `v-bind`. */
  hooks: TransitionProps;
}

/** Subset of `window.history.state` written by Vue Router for each history entry. */
interface RouterHistoryState {
  /** History stack index managed by Vue Router. */
  position?: number;
  /** Window scroll coordinates recorded by Vue Router before leaving the entry. */
  scroll?: { left: number; top: number } | null;
}

/** Reads Vue Router's state object from the current browser history entry. */
function readRouterHistoryState(): RouterHistoryState {
  return (history.state ?? {}) as RouterHistoryState;
}

/** Pins a `.page` wrapper to the viewport and sets its internal scroll offset to `scrollTop`. */
function pinPageLayer(element: Element, scrollTop: number): void {
  const pageElement = element as HTMLElement;
  Object.assign(pageElement.style, { inset: "0", overflow: "hidden", position: "fixed" });
  pageElement.scrollTop = scrollTop;
}

/** Returns a `.page` wrapper to normal document flow. */
function unpinPageLayer(element: Element): void {
  const pageElement = element as HTMLElement;
  pageElement.style.removeProperty("inset");
  pageElement.style.removeProperty("overflow");
  pageElement.style.removeProperty("position");
}

/**
 * Reads the vertical scroll offset for the page containing `element`.
 * While `usePageTransition` pins the enclosing `.page` wrapper as `position: fixed`, `window.scrollY` no longer
 * reflects that page's scroll position, so this reads the wrapper's `scrollTop` instead.
 * @param referenceElement An element inside the current page so it can find the correct `.page` wrapper.
 */
export function getPageScrollState(referenceElement: Element | null | undefined): PageScrollState {
  const pageElement = referenceElement?.closest<HTMLElement>(".page");
  if (pageElement?.style.position === "fixed") {
    return { isPinned: true, scrollTop: pageElement.scrollTop };
  }
  return { isPinned: false, scrollTop: window.scrollY };
}

/**
 * Tracks route navigation direction and provides `<Transition>` hooks that preserve scroll positions across slides.
 * Call once in `App.vue`.
 */
export function usePageTransition(router: Router): UsePageTransitionReturn {
  const direction = shallowRef<PageDirection>("forward");
  let previousHistoryPosition = readRouterHistoryState().position ?? 0;
  let enteringScrollTop = 0;

  // Vue Router increases `position` on `push` and forward navigation, decreases it on `back`, and leaves it unchanged
  // on `replace` (which slides forward).
  router.afterEach(() => {
    const currentPosition = readRouterHistoryState().position ?? 0;
    direction.value = currentPosition < previousHistoryPosition ? "back" : "forward";
    previousHistoryPosition = currentPosition;
  });

  const hooks: TransitionProps = {
    onAfterEnter: (element) => {
      unpinPageLayer(element);
      window.scrollTo({ behavior: "instant", top: enteringScrollTop });
    },
    onBeforeLeave: (element) => {
      // Runs while `window.scrollY` still holds the outgoing page's scroll position (`scrollBehavior` in
      // `src/router/index.ts` returns `false`, so Vue Router does not scroll `window` before the slide finishes).
      pinPageLayer(element, window.scrollY);
    },
    onEnter: (element) => {
      enteringScrollTop = direction.value === "back" ? (readRouterHistoryState().scroll?.top ?? 0) : 0;
      pinPageLayer(element, enteringScrollTop);
    },
    onEnterCancelled: unpinPageLayer,
  };

  return { direction, hooks };
}
