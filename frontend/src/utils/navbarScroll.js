/** Scroll-direction rules for the compact glass dock. */

export const NAVBAR_TOP_ZONE_PX = 72;
export const NAVBAR_SHRINK_TRAVEL_PX = 28;
export const NAVBAR_EXPAND_TRAVEL_PX = 18;
export const NAVBAR_MIN_SCROLL_RANGE_PX = 160;

const OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [aria-modal="true"], .chakra-modal__content-container, [data-radix-popper-content-wrapper]';

export function createNavbarScrollState(y = 0) {
  return { compact: false, lastY: y, anchorY: y };
}

/**
 * Advance the dock state for one scroll sample.
 * `anchorY` is the furthest point reached in the direction that keeps the
 * current state, so small jitter is ignored and slow drags still accumulate.
 */
export function nextNavbarScrollState(state, rawY, maxY) {
  const range = Math.max(0, maxY);
  // Clamping keeps iOS rubber-band bounce from reading as a direction change.
  const y = Math.min(Math.max(0, rawY), range);

  if (y <= NAVBAR_TOP_ZONE_PX || range < NAVBAR_MIN_SCROLL_RANGE_PX) {
    return { compact: false, lastY: y, anchorY: y };
  }

  if (state.compact) {
    const anchorY = Math.max(state.anchorY, y);
    if (anchorY - y >= NAVBAR_EXPAND_TRAVEL_PX) {
      return { compact: false, lastY: y, anchorY: y };
    }
    return { compact: true, lastY: y, anchorY };
  }

  const anchorY = Math.min(state.anchorY, y);
  if (y - anchorY >= NAVBAR_SHRINK_TRAVEL_PX) {
    return { compact: true, lastY: y, anchorY: y };
  }
  return { compact: false, lastY: y, anchorY };
}

/**
 * Resolve the page-level scroller for a scroll event target.
 * Returns the window for document scrolling, an element for a large inner
 * page container, or null for overlays, form fields, and small nested lists.
 */
export function resolvePageScroller(target, win) {
  const doc = win.document;
  if (
    target === win ||
    target === doc ||
    target === doc.documentElement ||
    target === doc.scrollingElement
  ) {
    return win;
  }
  if (!target || target.nodeType !== 1) return null;
  if (target === doc.body) {
    const bodyOverflow = win.getComputedStyle(doc.body).overflowY;
    const rootOverflow = win.getComputedStyle(doc.documentElement).overflowY;
    if (rootOverflow === "visible" || !/auto|scroll/.test(bodyOverflow)) {
      return win;
    }
    return doc.body;
  }
  if (/^(TEXTAREA|INPUT|SELECT)$/.test(target.tagName)) return null;
  if (target.clientHeight < win.innerHeight * 0.5) return null;
  if (target.clientWidth < win.innerWidth * 0.6) return null;
  if (target.closest?.(OVERLAY_SELECTOR)) return null;
  return target;
}

export function readScrollMetrics(scroller, win) {
  if (scroller === win) {
    const root = win.document.scrollingElement || win.document.documentElement;
    const y = win.scrollY || root.scrollTop || 0;
    const viewport = root.clientHeight || win.innerHeight;
    return { y, maxY: root.scrollHeight - viewport };
  }
  return {
    y: scroller.scrollTop,
    maxY: scroller.scrollHeight - scroller.clientHeight,
  };
}
