/**
 * Signed-out home / landing: one navy-slate family with the hero.
 * Keep in sync with `--hero-surface-*` in index.css and Hero.jsx blobs.
 */
export const HERO_SURFACE_LIGHT = "#2c3d4c";
export const HERO_SURFACE_DARK = "#071c2c";

/**
 * Continues the hero plane into Product Preview + features.
 * Dark: solid hero blue (no near-black jump). Light: soft blue-slate, not zinc-white.
 */
export const landingMainCanvas =
  "bg-gradient-to-b from-slate-200/95 via-slate-100 to-[#f4f6f8] dark:bg-[var(--hero-surface-dark,#071c2c)]";

/** @deprecated use landingMainCanvas — alias for older imports */
export const landingDarkMainCanvas =
  "dark:bg-[var(--hero-surface-dark,#071c2c)]";

/** Feature cards, CTA — consistent raised surface */
export const landingDarkRaised =
  "dark:border-[#1e3f5c]/40 dark:bg-gradient-to-br dark:from-[#0b1926] dark:via-[#0f2233] dark:to-[#152a3e]";

/** Icon chips — same palette, vertical gradient */
export const landingDarkPill =
  "dark:border-[#1e3f5c]/40 dark:bg-gradient-to-b dark:from-[#0c1b2a] dark:to-[#152838]";
