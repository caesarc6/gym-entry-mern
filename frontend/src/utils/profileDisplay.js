const PLACEHOLDERS = new Set([
  "not set",
  "not specified",
  "no bio available",
  "name",
  "username",
]);

/** Trimmed profile text, or empty when the value is missing or a stored placeholder. */
export function visibleProfileText(value) {
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  if (PLACEHOLDERS.has(text.toLowerCase())) return "";
  return text;
}

export function profileMetaLine(goal, gymName) {
  return [visibleProfileText(goal), visibleProfileText(gymName)]
    .filter(Boolean)
    .join(" · ");
}

export function formatStatCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 10000) return String(Math.round(n));
  if (n < 1_000_000) {
    const compact = n / 1000;
    return `${compact >= 100 ? Math.round(compact) : compact.toFixed(1).replace(/\.0$/, "")}k`;
  }
  const compact = n / 1_000_000;
  return `${compact.toFixed(1).replace(/\.0$/, "")}m`;
}

export function followActionLabel({
  isOwn,
  isFollowing,
  hasFollowRequest,
  isFollowingLoadingInitial,
} = {}) {
  if (isOwn) return "Edit profile";
  if (isFollowingLoadingInitial) return "Loading...";
  if (isFollowing) return "Following";
  if (hasFollowRequest) return "Cancel request";
  return "Follow";
}
