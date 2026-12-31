/**
 * Signed-out home / landing — keep hero + body in the same family as
 * workflow `background` / `card` tokens (Feed, Log, Settings).
 * Keep in sync with `--hero-surface-*` in index.css and Hero.jsx blobs.
 */
export const HERO_SURFACE_LIGHT = "#3a4552";
export const HERO_SURFACE_DARK = "#121721";

/**
 * Rest of landing uses the same page canvas as signed-in tabs.
 * Hero fades into this via a gradient veil in Hero.jsx — no second theme.
 */
export const landingMainCanvas = "bg-background text-foreground";

/** @deprecated use landingMainCanvas — alias for older imports */
export const landingDarkMainCanvas = "dark:bg-background";

/** Feature cards, CTA — workflow card surface (not a separate navy marketing fill) */
export const landingDarkRaised =
  "dark:border-border dark:bg-card dark:shadow-soft";

/** Icon chips — muted workflow surface */
export const landingDarkPill =
  "dark:border-border dark:bg-muted dark:shadow-none";
