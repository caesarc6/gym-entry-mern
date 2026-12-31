/** Shared springs and gesture math for fluid, interruptible UI. */

export const SPRING_MOVE = { type: "spring", bounce: 0, duration: 0.4 };
export const SPRING_SHEET = { type: "spring", bounce: 0.18, duration: 0.32 };
export const SPRING_DOCK = { type: "spring", bounce: 0, duration: 0.38 };
export const SPRING_PRESS = { type: "spring", bounce: 0, duration: 0.22 };
export const SPRING_MENU = { type: "spring", bounce: 0, duration: 0.34 };

export const REDUCED_CROSSFADE = { duration: 0.12, ease: "easeOut" };

export function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function motionTransition(reduced, spring = SPRING_MOVE) {
  return reduced ? REDUCED_CROSSFADE : spring;
}

/**
 * Project a resting position from release velocity.
 * Uses exponential decay: distance ≈ v * rate / (1 - rate), with v in px/ms.
 */
export function projectMomentum(velocityPxPerSec, decelerationRate = 0.998) {
  if (!Number.isFinite(velocityPxPerSec)) return 0;
  const rate = Math.min(0.999, Math.max(0.9, decelerationRate));
  return ((velocityPxPerSec / 1000) * rate) / (1 - rate);
}

/** iOS-style rubber band: resistance grows as the offset leaves the bound. */
export function rubberband(offset, dimension, constant = 0.55) {
  if (!Number.isFinite(offset) || !(dimension > 0)) return 0;
  const sign = offset < 0 ? -1 : 1;
  const abs = Math.abs(offset);
  return (sign * (1 - 1 / ((abs * constant) / dimension + 1)) * dimension);
}

export function nearestSnap(projected, points) {
  if (!points.length) return projected;
  let best = points[0];
  let bestDist = Math.abs(projected - best);
  for (let i = 1; i < points.length; i += 1) {
    const dist = Math.abs(projected - points[i]);
    if (dist < bestDist) {
      best = points[i];
      bestDist = dist;
    }
  }
  return best;
}

export function fluidModalOverlayMotion(reduced) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_CROSSFADE },
      exit: { opacity: 0, transition: REDUCED_CROSSFADE },
    };
  }
  return {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: SPRING_MOVE },
    exit: { opacity: 0, transition: { ...SPRING_MOVE, duration: 0.28 } },
  };
}

export function fluidModalContentMotion(reduced, { sheet = false } = {}) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_CROSSFADE },
      exit: { opacity: 0, transition: REDUCED_CROSSFADE },
    };
  }
  if (sheet) {
    return {
      initial: { opacity: 0.4, y: 48, scale: 0.98, filter: "blur(10px)" },
      animate: {
        opacity: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        transition: SPRING_SHEET,
      },
      exit: {
        opacity: 0,
        y: 36,
        scale: 0.98,
        filter: "blur(8px)",
        transition: { ...SPRING_SHEET, bounce: 0 },
      },
    };
  }
  return {
    initial: { opacity: 0, scale: 0.96, y: 10, filter: "blur(12px)" },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      filter: "blur(0px)",
      transition: SPRING_MOVE,
    },
    exit: {
      opacity: 0,
      scale: 0.98,
      y: 8,
      filter: "blur(8px)",
      transition: { ...SPRING_MOVE, duration: 0.28 },
    },
  };
}

export function fluidMenuMotion(reduced) {
  const style = {
    transformOrigin:
      "var(--radix-dropdown-menu-content-transform-origin, top right)",
  };
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: REDUCED_CROSSFADE },
      exit: { opacity: 0, transition: REDUCED_CROSSFADE },
      style,
    };
  }
  return {
    initial: { opacity: 0, scale: 0.94, y: -6, filter: "blur(10px)" },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      filter: "blur(0px)",
      transition: SPRING_MENU,
    },
    exit: {
      opacity: 0,
      scale: 0.96,
      y: -4,
      filter: "blur(8px)",
      transition: { ...SPRING_MENU, duration: 0.24 },
    },
    style,
  };
}
