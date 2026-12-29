// Registered here so the existing test script runs these cases.
import "./navbarScroll.test.js";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as server from "../../../backend/utils/workoutParser.js";
import { gainsForBuckets } from "./liftProgress.js";
import {
  cleanExerciseName,
  formatSetReps,
  parseExerciseLine,
  parseWorkoutDescription,
  recognizeWorkoutLines,
} from "./workoutParser.js";

describe("frontend workoutParser colon pauses", () => {
  it("keeps a colon pause inside one set", () => {
    const exercise = parseExerciseLine("Assisted Dips 50lbs - 8 6:2 4:1:1");
    assert.deepEqual(
      exercise.sets.map((set) => set.reps),
      [8, 8, 6],
    );
    assert.deepEqual(exercise.sets.map(formatSetReps), ["8", "6:2", "4:1:1"]);
  });

  it("shows the pause in the Progress will track preview", () => {
    assert.deepEqual(
      recognizeWorkoutLines(
        "Assisted Dips 50lbs - 8 6:2 6:2\nPull Ups - 6:2\nBench Press 135lbs - 8 8",
      ),
      [
        {
          name: "Assisted Dips",
          detail: "50 lbs · 3 sets",
          reps: "8, 6:2, 6:2 reps",
        },
        { name: "Pull-Ups", detail: "1 set", reps: "6:2 reps" },
        { name: "Bench Press", detail: "135 lbs · 2 sets" },
      ],
    );
  });

  it("shows the pause in lift progress gains", () => {
    const [[gain]] = gainsForBuckets(
      {},
      [
        { createdAt: "2026-01-01T12:00:00", description: "Pull Ups - 6:2" },
        { createdAt: "2026-01-02T12:00:00", description: "Pull Ups - 8:2" },
      ],
      [{ start: new Date("2026-01-02T00:00:00"), end: new Date("2026-01-03T00:00:00") }],
    );
    assert.equal(gain.from, "6:2 reps");
    assert.equal(gain.to, "8:2 reps");
  });

  it("keeps clock durations as time", () => {
    assert.deepEqual(
      recognizeWorkoutLines("Treadmill - 12:00\nPlank - 1:30 1:30\ntreadmill , 20 min"),
      [
        { name: "Treadmill", detail: "12 min" },
        { name: "Plank", detail: "3 min" },
        { name: "Treadmill", detail: "20 min" },
      ],
    );
  });

  it("strips trailing commas from names", () => {
    assert.equal(cleanExerciseName("treadmill ,"), "Treadmill");
    assert.equal(parseExerciseLine("Pull Ups , 10 8").name, "Pull-Ups");
  });

  it("matches the server parser", () => {
    for (const line of [
      "Assisted Dips 50lbs - 8 6:2 6:2",
      "Cable Tricep Pulldown 70lbs - 9:3 7:2 4:1:1",
      "Assisted Dips 50lbs 10:1 7:1",
      "Pull Ups - 6:2 6:2",
      "Bench Press 135lbs - 6 : 2, 12:10",
      "Bench Press 100lbs - 6:2x2",
      "Bench Press 135lbs - 8x2, 7x1, 8x1",
      "RDL 185 lbs x 8 8 8",
      "Treadmill - 12:00",
      "Treadmill 12:00",
      "treadmill , 12:00",
      "Plank - 1:30",
      "Stair master - lvl2 2mins, lvl8 25:09mins",
      "Sled Push - 2:00",
      "Workout at 12:00",
      "Pull Ups, 10 8",
      "Bench Press, 135lbs - 10 8",
      "Bench Press 135lbs, 10 8",
      "Bench Press 135lbs - 10, 8,",
    ]) {
      assert.deepEqual(
        parseWorkoutDescription(line),
        server.parseWorkoutDescription(line),
        line,
      );
    }
    assert.equal(
      cleanExerciseName("new lift ,"),
      server.cleanExerciseName("new lift ,"),
    );
  });
});
