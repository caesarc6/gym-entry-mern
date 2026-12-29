const startOfDay = (date) => {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

const formatDate = (date, options) => date.toLocaleDateString("en-US", options);

export const formatBucketPeriod = (timeframe, start, end, now = new Date()) => {
  const lastDay = addDays(end, -1);
  const crossesYear =
    start.getFullYear() !== now.getFullYear() ||
    lastDay.getFullYear() !== now.getFullYear();

  if (timeframe === "7d") {
    return formatDate(start, {
      weekday: "short",
      month: "short",
      day: "numeric",
      ...(crossesYear ? { year: "numeric" } : {}),
    });
  }

  if (timeframe === "30d") {
    const day = { month: "short", day: "numeric" };
    const withYear = { ...day, year: "numeric" };
    const first = formatDate(
      start,
      start.getFullYear() !== lastDay.getFullYear() ? withYear : day,
    );
    return `${first} – ${formatDate(lastDay, crossesYear ? withYear : day)}`;
  }

  return formatDate(start, { month: "long", year: "numeric" });
};

export const formatWorkoutCount = (count) =>
  `${count} workout${count === 1 ? "" : "s"}`;

export const collectSessions = (exercises) => {
  const byId = new Map();
  Object.values(exercises || {}).forEach((stats) => {
    (stats.history || []).forEach((point) => {
      const date = new Date(point.date);
      if (Number.isNaN(date.getTime())) return;
      const id = String(point.workoutId || date.toISOString());
      if (!byId.has(id)) byId.set(id, date);
    });
  });
  return [...byId.values()];
};

export const buildSessionBuckets = (timeframe, sessions, now = new Date()) => {
  const today = startOfDay(now);
  let buckets = [];

  if (timeframe === "7d") {
    buckets = Array.from({ length: 7 }, (_, index) => {
      const start = addDays(today, index - 6);
      return {
        label: start.toLocaleDateString("en-US", { weekday: "narrow" }),
        start,
        end: addDays(start, 1),
      };
    });
  } else if (timeframe === "30d") {
    // Five week bars so the chart covers the full rolling ~30-day API window
    // (four bars previously started at today-27 and dropped the oldest sessions).
    buckets = Array.from({ length: 5 }, (_, index) => {
      const start = addDays(today, (index - 4) * 7 - 6);
      return {
        label: start.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        start,
        end: addDays(start, 7),
      };
    });
  } else if (timeframe === "90d") {
    // Four calendar months so early days of a rolling 90d window are not clipped.
    buckets = Array.from({ length: 4 }, (_, index) => {
      const start = new Date(today.getFullYear(), today.getMonth() - (3 - index), 1);
      return {
        label: start.toLocaleDateString("en-US", { month: "short" }),
        start,
        end: new Date(start.getFullYear(), start.getMonth() + 1, 1),
      };
    });
  } else {
    buckets = Array.from({ length: 12 }, (_, index) => {
      const start = new Date(
        today.getFullYear(),
        today.getMonth() - (11 - index),
        1,
      );
      return {
        label: start.toLocaleDateString("en-US", { month: "narrow" }),
        start,
        end: new Date(start.getFullYear(), start.getMonth() + 1, 1),
      };
    });
  }

  return buckets.map((bucket) => ({
    ...bucket,
    period: formatBucketPeriod(timeframe, bucket.start, bucket.end, now),
    count: sessions.filter(
      (date) => date >= bucket.start && date < bucket.end,
    ).length,
  }));
};
