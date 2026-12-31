const lightPostUrl = new URL("../assets/defaultBg.jpg", import.meta.url).href;
const nightPostUrl = new URL("../assets/defaultBgNight.jpg", import.meta.url).href;

export const LEGACY_DEFAULT_POST_IMAGE =
  "https://coffective.com/wp-content/uploads/2018/06/default-featured-image.png.jpg";

let preloadStarted = false;

/** Empty, legacy remote placeholder, or generated “No Image” art. */
export function isPlaceholderPostImage(imageUrl) {
  if (typeof imageUrl !== "string") return true;
  const trimmed = imageUrl.trim();
  if (!trimmed) return true;
  if (trimmed === LEGACY_DEFAULT_POST_IMAGE) return true;
  if (trimmed === lightPostUrl || trimmed === nightPostUrl) return true;
  if (
    trimmed.includes("data:image/svg+xml") &&
    (trimmed.includes("No Image") || trimmed.includes("%3ENo Image%3C"))
  ) {
    return true;
  }
  return false;
}

/** Theme-specific artwork used when a post has no uploaded photo. */
export function defaultPostImageUrl(theme) {
  return theme === "light" ? lightPostUrl : nightPostUrl;
}

/** Real upload when present, otherwise the local light or dark default. */
export function postImageSrc(imageUrl, theme) {
  return isPlaceholderPostImage(imageUrl)
    ? defaultPostImageUrl(theme)
    : imageUrl.trim();
}

/** Fetch each default file once so profile grids reuse the cached asset. */
export function preloadDefaultPostImages() {
  if (preloadStarted || typeof Image === "undefined") return;
  preloadStarted = true;
  for (const src of [lightPostUrl, nightPostUrl]) {
    const image = new Image();
    image.decoding = "async";
    image.src = src;
  }
}

if (typeof window !== "undefined") {
  preloadDefaultPostImages();
}
