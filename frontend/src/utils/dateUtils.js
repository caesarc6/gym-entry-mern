/**
 * Utility functions for handling dates consistently across the application
 */

/**
 * Resolve a post timestamp the same way as feed formatting helpers.
 * ISO timestamps keep their real clock time; date-only strings stay local.
 *
 * @param {string|Date|number} dateString
 * @returns {Date|null}
 */
const resolvePostDate = (dateString) => {
  if (!dateString && dateString !== 0) return null;

  let date;
  if (dateString instanceof Date) {
    date = dateString;
  } else if (typeof dateString === "string" && dateString.includes("T")) {
    date = new Date(dateString);
  } else {
    date = parseDateSafe(dateString);
  }

  if (!date || Number.isNaN(date.getTime())) return null;
  return date;
};

/**
 * Absolute caption for workout posts (detail / older surfaces).
 * Short month + day (e.g. "Nov 4"), time, and year only when the post
 * is more than one year old — localized via the runtime locale.
 *
 * @param {string|Date} dateString
 * @param {Date} [now]
 * @returns {string}
 */
export const formatPostDate = (dateString, now = new Date()) => {
  try {
    const date = resolvePostDate(dateString);
    if (!date) return "";

    const oneYearAgo = new Date(now);
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const includeYear = date.getTime() < oneYearAgo.getTime();

    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      ...(includeYear ? { year: "numeric" } : {}),
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

/**
 * Compact relative time for feed/profile card headers (e.g. "2h", "3d").
 * Falls back to a short date (no clock time) once older than ~5 weeks.
 *
 * @param {string|Date} dateString
 * @param {Date} [now]
 * @returns {string}
 */
export const formatRelativePostTime = (dateString, now = new Date()) => {
  try {
    const date = resolvePostDate(dateString);
    if (!date) return "";

    const diffMs = now.getTime() - date.getTime();
    if (diffMs < 60_000) return "now";

    const minutes = Math.floor(diffMs / 60_000);
    if (minutes < 60) return `${minutes}m`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d`;

    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${weeks}w`;

    const oneYearAgo = new Date(now);
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const includeYear = date.getTime() < oneYearAgo.getTime();

    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(includeYear ? { year: "numeric" } : {}),
    });
  } catch {
    return "";
  }
};

/**
 * Safely formats a date string to display as a local date
 * Handles timezone issues by ensuring the date is treated as local time
 * @param {string|Date} dateString - The date to format
 * @returns {string} - Formatted date string (MM/DD/YYYY)
 */
export const formatDateSafe = (dateString) => {
  if (!dateString) return "";

  try {
    // If it's already a Date object, use it directly
    let date;
    if (dateString instanceof Date) {
      date = dateString;
    } else {
      // Handle both ISO strings and YYYY-MM-DD format
      if (typeof dateString === "string" && dateString.includes("T")) {
        // It's an ISO string, check for timezone issues
        const isoDate = new Date(dateString);

        // Check if this is likely a timezone issue:
        // Any date that ends with T00:00:00.000Z or similar is likely a timezone issue
        // because it was stored as UTC midnight when it should be local midnight
        const isLikelyTimezoneIssue =
          dateString.endsWith("T00:00:00.000Z") ||
          dateString.endsWith("T00:00:00Z") ||
          (isoDate.getUTCHours() === 0 &&
            isoDate.getUTCMinutes() === 0 &&
            isoDate.getUTCSeconds() === 0);

        if (isLikelyTimezoneIssue) {
          // Extract the date part and treat it as local time
          const dateOnly = dateString.split("T")[0];
          const [year, month, day] = dateOnly.split("-");
          date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        } else {
          date = isoDate;
        }
      } else {
        // It's a YYYY-MM-DD string, treat as local date
        const [year, month, day] = dateString.split("-");
        date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
    }

    return date.toLocaleDateString();
  } catch (error) {
    return "";
  }
};

/**
 * Formats a date for display with time
 * @param {string|Date} dateString - The date to format
 * @returns {string} - Formatted date and time string
 */
export const formatDateTimeSafe = (dateString) => {
  if (!dateString) return "";

  try {
    let date;
    if (dateString instanceof Date) {
      date = dateString;
    } else {
      if (typeof dateString === "string" && dateString.includes("T")) {
        date = new Date(dateString);
      } else {
        const [year, month, day] = dateString.split("-");
        date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      }
    }

    return date.toLocaleString();
  } catch (error) {
    return "";
  }
};

/**
 * Gets today's date in YYYY-MM-DD format for form inputs
 * @returns {string} - Today's date in YYYY-MM-DD format
 */
export const getTodayDateString = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

/**
 * Converts a date string to a Date object, handling timezone issues
 * @param {string} dateString - Date string in YYYY-MM-DD or ISO format
 * @returns {Date} - Date object in local timezone
 */
export const parseDateSafe = (dateString) => {
  if (!dateString) return null;

  try {
    if (typeof dateString === "string" && !dateString.includes("T")) {
      // YYYY-MM-DD format - treat as local date
      const [year, month, day] = dateString.split("-");
      return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    } else if (typeof dateString === "string" && dateString.includes("T")) {
      // ISO string - check for timezone issues
      const isoDate = new Date(dateString);

      // Check if this is likely a timezone issue:
      // Any date that ends with T00:00:00.000Z or similar is likely stored as UTC midnight
      // when it should be interpreted as a local date
      const isLikelyTimezoneIssue =
        dateString.endsWith("T00:00:00.000Z") ||
        dateString.endsWith("T00:00:00Z") ||
        (isoDate.getUTCHours() === 0 &&
          isoDate.getUTCMinutes() === 0 &&
          isoDate.getUTCSeconds() === 0);

      if (isLikelyTimezoneIssue) {
        // Extract the date part and treat it as local time
        const dateOnly = dateString.split("T")[0];
        const [year, month, day] = dateOnly.split("-");
        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      } else {
        return isoDate;
      }
    } else {
      // Already a Date object or other format
      return new Date(dateString);
    }
  } catch (error) {
    return null;
  }
};
