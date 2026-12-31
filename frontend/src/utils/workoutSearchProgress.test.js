import assert from "node:assert/strict";
import test from "node:test";
import {
  formatWorkoutPointPopup,
  workoutSessionPoint,
} from "./workoutSearchProgress.js";

test("workout popup lists weight with each set's reps, not the rep sum", () => {
  const point = workoutSessionPoint({
    entryId: "e1",
    title: "Push Day",
    workoutDate: "2026-12-28T12:00:00.000Z",
    exercises: [
      {
        name: "Bench Press",
        maxWeight: 225,
        totalReps: 22,
        sets: [
          { reps: 8, weight: 225, unit: "lbs" },
          { reps: 8, weight: 225, unit: "lbs" },
          { reps: 6, weight: 225, unit: "lbs" },
        ],
      },
    ],
  });

  assert.equal(point.weight, 225);
  assert.deepEqual(point.setLabels, ["8", "8", "6"]);
  const popup = formatWorkoutPointPopup(point);
  assert.equal(popup.title, "225 lbs");
  assert.match(popup.subtitle, /8, 8, 6 reps/);
  assert.match(popup.subtitle, /3 sets/);
  assert.doesNotMatch(popup.subtitle, /22/);
});
