/**
 * Signed-out home / landing — same canvas, type, and card language as
 * signed-in Feed / Log / Progress / Settings.
 * Keep in sync with `--hero-surface-*` in index.css and Hero.jsx blobs.
 */
export const HERO_SURFACE_LIGHT = "#3a4552";
export const HERO_SURFACE_DARK = "#121721";

/**
 * Rest of landing uses the same page canvas as signed-in tabs.
 */
export const landingMainCanvas = "landing-page bg-background text-foreground";

/** @deprecated use landingMainCanvas — alias for older imports */
export const landingDarkMainCanvas = "dark:bg-background";

/** Feature cards, CTA — workflow card surface (not a separate navy marketing fill) */
export const landingDarkRaised =
  "dark:border-border dark:bg-card dark:shadow-soft";

/** Icon chips — muted workflow surface */
export const landingDarkPill =
  "dark:border-border dark:bg-muted dark:shadow-none";

/** Inter / SF stack used on signed-in screens. */
export const landingHeadingClassName =
  "font-sans font-medium tracking-display text-foreground";

export const landingEyebrowClassName =
  "text-[0.7rem] font-medium uppercase tracking-[0.2em] text-muted-foreground";
