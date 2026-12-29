import { useCallback, useEffect, useRef, useState } from "react";
import {
  createNavbarScrollState,
  nextNavbarScrollState,
  readScrollMetrics,
  resolvePageScroller,
} from "../utils/navbarScroll";

const SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
  "Spacebar",
]);

/**
 * Tracks whether the dock should be compact based on page scrolling.
 * Listens in the capture phase so inner scroll containers are seen too.
 */
export function useNavbarCompact(routeKey, enabled = true) {
  const [compact, setCompact] = useState(false);
  const resetRef = useRef(() => {});

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      setCompact(false);
      return undefined;
    }

    let scroller = window;
    let state = createNavbarScrollState(readScrollMetrics(window, window).y);
    // Route changes can restore scroll programmatically; wait for a real
    // user gesture before shrinking again.
    let armed = false;
    let frame = 0;
    const pending = new Set();
    const lastSeen = new WeakMap();

    const publish = (next) => {
      if (next.compact !== state.compact) setCompact(next.compact);
      state = next;
    };

    const reset = () => {
      armed = false;
      pending.clear();
      const { y } = readScrollMetrics(scroller, window);
      state = createNavbarScrollState(y);
      setCompact(false);
    };
    resetRef.current = reset;
    setCompact(false);

    const flush = () => {
      frame = 0;
      for (const target of pending) {
        const { y, maxY } = readScrollMetrics(target, window);
        const previous = lastSeen.get(target);
        lastSeen.set(target, y);

        if (target !== scroller) {
          if (previous === y) continue;
          scroller = target;
          const start = previous ?? y;
          state = { compact: state.compact, lastY: start, anchorY: start };
        }
        if (!armed) {
          state = createNavbarScrollState(y);
          continue;
        }
        publish(nextNavbarScrollState(state, y, maxY));
      }
      pending.clear();
    };

    const onScroll = (event) => {
      const target = resolvePageScroller(event.target, window);
      if (!target) return;
      pending.add(target);
      if (!frame) frame = window.requestAnimationFrame(flush);
    };

    const arm = () => {
      if (armed) return;
      armed = true;
      // Re-baseline so any restoration that landed before this gesture is ignored.
      const { y } = readScrollMetrics(scroller, window);
      state = createNavbarScrollState(y);
      pending.clear();
    };
    const onKeyDown = (event) => {
      if (SCROLL_KEYS.has(event.key)) arm();
    };
    const onPointerDown = (event) => {
      if (event.pointerType === "touch") return;
      if (event.target?.closest?.("[data-eg-dock]")) return;
      arm();
    };

    const passive = { passive: true, capture: true };
    lastSeen.set(window, state.lastY);
    window.addEventListener("scroll", onScroll, passive);
    window.addEventListener("wheel", arm, passive);
    window.addEventListener("touchmove", arm, passive);
    window.addEventListener("keydown", onKeyDown, passive);
    window.addEventListener("pointerdown", onPointerDown, passive);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      resetRef.current = () => {};
      window.removeEventListener("scroll", onScroll, passive);
      window.removeEventListener("wheel", arm, passive);
      window.removeEventListener("touchmove", arm, passive);
      window.removeEventListener("keydown", onKeyDown, passive);
      window.removeEventListener("pointerdown", onPointerDown, passive);
    };
  }, [routeKey, enabled]);

  const expand = useCallback(() => resetRef.current(), []);
  return [compact, expand];
}
