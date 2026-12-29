import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildSessionBuckets,
  collectSessions,
  formatWorkoutCount,
} from "./sessionBuckets.js";

const now = new Date(2026, 11, 29, 12);
const at = (month, day, year = 2026) => new Date(year, month - 1, day, 9);

describe("session buckets", () => {
  it("counts each workout once", () => {
    const point = { workoutId: "a", date: at(12, 28).toISOString() };
    const sessions = collectSessions({
      Squat: { history: [point] },
      Bench: { history: [point] },
    });
    assert.equal(sessions.length, 1);
  });

  it("describes week bars by day", () => {
    const buckets = buildSessionBuckets("7d", [at(12, 29), at(12, 29), at(12, 23)], now);
    assert.equal(buckets.length, 7);
    assert.equal(buckets[0].period, "Wed, Dec 23");
    assert.equal(buckets[0].count, 1);
    assert.equal(buckets[6].period, "Tue, Dec 29");
    assert.equal(buckets[6].count, 2);
  });

  it("describes month bars by an inclusive date range", () => {
    const buckets = buildSessionBuckets("30d", [at(12, 22), at(12, 23)], now);
    assert.equal(buckets.length, 5);
    assert.equal(buckets[3].period, "Dec 16 – Dec 22");
    assert.equal(buckets[3].count, 1);
    assert.equal(buckets[4].period, "Dec 23 – Dec 29");
    assert.equal(buckets[4].count, 1);
  });

  it("includes years when a range crosses into a new year", () => {
    const buckets = buildSessionBuckets("30d", [], new Date(2027, 0, 2, 12));
    assert.equal(buckets[4].period, "Dec 27, 2026 – Jan 2, 2027");
    assert.equal(buckets[3].period, "Dec 20 – Dec 26, 2026");
  });

  it("describes 3 month and year bars by calendar month", () => {
    const quarter = buildSessionBuckets("90d", [at(9, 30), at(12, 1)], now);
    assert.deepEqual(
      quarter.map((bucket) => bucket.period),
      ["September 2026", "October 2026", "November 2026", "December 2026"],
    );
    assert.deepEqual(quarter.map((bucket) => bucket.count), [1, 0, 0, 1]);

    const year = buildSessionBuckets("1y", [at(3, 15)], new Date(2027, 1, 10, 12));
    assert.equal(year.length, 12);
    assert.equal(year[0].period, "March 2026");
    assert.equal(year[0].count, 1);
    assert.equal(year[11].period, "February 2027");
  });

  it("pluralizes workout counts", () => {
    assert.equal(formatWorkoutCount(0), "0 workouts");
    assert.equal(formatWorkoutCount(1), "1 workout");
    assert.equal(formatWorkoutCount(3), "3 workouts");
  });
});
