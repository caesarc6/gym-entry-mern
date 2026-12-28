import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  RECENT_EXERCISE_LIMIT,
  pickStrongestLift,
  summarizeExerciseProgress,
  toExercisePoint,
} from "./exerciseProgress.js";
import { parseExerciseLine } from "./workoutParser.js";

const point = (day, weight, reps = 10) =>
  toExercisePoint(
    {
      _id: `w${day}`,
      entryId: `e${day}`,
      title: "Push",
      workoutDate: new Date(Date.UTC(2026, 0, day)),
    },
    {
      maxWeight: weight,
      totalReps: reps,
      totalVolume: weight * reps,
      sets: [{ reps, weight, unit: "lbs" }],
    },
  );

describe("exercise progress", () => {
  it("keeps the post id and per-set reps", () => {
    const p = point(1, 100, 8);
    assert.equal(p.entryId, "e1");
    assert.equal(p.sets, 1);
    assert.deepEqual(p.setReps, [8]);
    assert.deepEqual(p.setLabels, ["8"]);
  });

  it("keeps paused reps in setLabels and numeric totals in setReps", () => {
    const exercise = parseExerciseLine("Assisted Dips 50lbs - 8 6:2 4:1:1");
    const p = toExercisePoint(
      { _id: "w1", entryId: "e1", title: "Push", workoutDate: new Date() },
      exercise,
    );
    assert.equal(p.sets, 3);
    assert.deepEqual(p.setReps, [8, 8, 6]);
    assert.deepEqual(p.setLabels, ["8", "6:2", "4:1:1"]);
  });

  it("picks the heaviest lift and breaks ties with the latest session", () => {
    const best = pickStrongestLift([point(1, 200), point(2, 225), point(3, 225), point(4, 180)]);
    assert.equal(best.entryId, "e3");
  });

  it("falls back to total reps for unweighted exercises", () => {
    const best = pickStrongestLift([point(1, 0, 20), point(2, 0, 30), point(3, 0, 25)]);
    assert.equal(best.entryId, "e2");
  });

  it("reports all-time strongest and recent sessions outside the window", () => {
    const points = Array.from({ length: 12 }, (_, i) => point(i + 1, 100 + i));
    const summary = summarizeExerciseProgress("Bench Press", points, new Date(Date.UTC(2026, 5, 1)));
    assert.equal(summary.dataPoints.length, 0);
    assert.equal(summary.strongest.entryId, "e12");
    assert.equal(summary.recent.length, RECENT_EXERCISE_LIMIT);
    assert.equal(summary.recent[0].entryId, "e12");
  });
});
