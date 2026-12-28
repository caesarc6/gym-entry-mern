import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseCardioLine,
  parseExerciseLine,
  parseWorkoutDescription,
  cleanExerciseName,
  formatSetReps,
  hasPausedSet,
} from "./workoutParser.js";

const setReps = (exercise) => (exercise?.sets || []).map((s) => s.reps);
const setText = (exercise) => (exercise?.sets || []).map(formatSetReps);

describe("workoutParser colon pauses inside a set", () => {
  it("keeps each colon pause inside one set (Chest bicep pattern)", () => {
    const exercise = parseExerciseLine("Assisted Dips 50lbs - 8 6:2 6:2");
    assert.ok(exercise, "expected exercise to parse");
    assert.deepEqual(setReps(exercise), [8, 8, 8]);
    assert.deepEqual(setText(exercise), ["8", "6:2", "6:2"]);
    assert.equal(exercise.sets[0].repSegments, undefined);
    assert.deepEqual(exercise.sets[1].repSegments, [6, 2]);
    assert.equal(exercise.totalVolume, 50 * 24);
    assert.equal(exercise.maxWeight, 50);
    assert.equal(exercise.totalReps, 24);
    // Line weight applied to every segment — no invented assist/drop weights
    assert.ok(exercise.sets.every((s) => s.weight === 50 && s.unit === "lbs"));
  });

  it("sums paused reps like 10:1 and 7:1 into one set each", () => {
    const exercise = parseExerciseLine("Assisted Pull Ups 80lbs - 10:1 7:1");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [11, 8]);
    assert.equal(exercise.totalReps, 19);
    assert.equal(exercise.maxWeight, 80);
  });

  it("keeps multi-pause tokens like 9:3 / 4:1:1 as one set each (Back tri legs)", () => {
    const exercise = parseExerciseLine(
      "Cable Tricep Pulldown 70lbs - 9:3 7:2 4:1:1",
    );
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [12, 9, 6]);
    assert.deepEqual(exercise.sets[2].repSegments, [4, 1, 1]);
    assert.equal(exercise.totalReps, 27);
    assert.ok(exercise.sets.every((s) => s.weight === 70));
  });

  it("parses colon schemes without a dash between weight and reps", () => {
    const exercise = parseExerciseLine("Assisted Dips 50lbs 10:1 7:1");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [11, 8]);
  });

  it("parses bodyweight lines that only use colon schemes", () => {
    const exercise = parseExerciseLine("Pull Ups - 6:2 6:2");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [8, 8]);
    assert.deepEqual(setText(exercise), ["6:2", "6:2"]);
    assert.equal(exercise.totalVolume, 16);
    assert.equal(exercise.maxWeight, 0);
  });

  it("turns the two skipped Mac entries into ≥1 exercises each", () => {
    // Token patterns from live skippedEmptyLooksLikeLift samples
    // (entry 6af9dd81… Chest bicep; entry 6aef5c3d… Back tri legs)
    const chestBicep = parseWorkoutDescription(
      [
        "Assisted Dips 50lbs - 8 6:2 6:2",
        "Assisted Pull Ups 80lbs - 10:1 7:1",
        "DB Curls 35lbs - 12 12 10",
      ].join("\n"),
    );
    assert.ok(chestBicep.length >= 2);
    assert.deepEqual(setReps(chestBicep[0]), [8, 8, 8]);
    assert.deepEqual(setReps(chestBicep[1]), [11, 8]);

    const backTriLegs = parseWorkoutDescription(
      [
        "Lat Pulldown 120lbs - 9:3",
        "Cable Tricep Pulldown 70lbs - 7:2",
        "Overhead Tri Ext 40lbs - 4:1:1",
      ].join("\n"),
    );
    assert.equal(backTriLegs.length, 3);
    assert.deepEqual(setReps(backTriLegs[0]), [12]);
    assert.deepEqual(setReps(backTriLegs[1]), [9]);
    assert.deepEqual(setReps(backTriLegs[2]), [6]);
  });
});

describe("workoutParser existing formats still work", () => {
  it("parses plain spaced reps", () => {
    const exercise = parseExerciseLine("DumbBell Curls 35lbs - 12 12 10 8");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [12, 12, 10, 8]);
  });

  it("parses NxM multiply notation", () => {
    const exercise = parseExerciseLine("Bench Press 135lbs - 8x2, 7x1, 8x1");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [8, 8, 7, 8]);
  });

  it("parses weight x reps without a dash", () => {
    const exercise = parseExerciseLine("RDL 185 lbs x 8 8 8");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [8, 8, 8]);
    assert.equal(exercise.maxWeight, 185);
  });

  it("parses missing dash between weight and reps", () => {
    const exercise = parseExerciseLine("Bench Press 135lbs 5 5 5");
    assert.ok(exercise);
    assert.deepEqual(setReps(exercise), [5, 5, 5]);
  });

  it("parses mixed plain and multiply tokens with colon nearby", () => {
    const exercise = parseExerciseLine("Row Machine 100lbs - 8x2, 6:2");
    assert.ok(exercise);
    assert.deepEqual(setText(exercise), ["8", "8", "6:2"]);
  });
});

describe("workoutParser cardio name cleanup (Tier A)", () => {
  it("does not keep commas or param crumbs in treadmill names", () => {
    const cardio = parseCardioLine(
      "Treadmill - 20mins , lvl 4.5, incline 4.5",
    );
    assert.ok(cardio);
    assert.equal(cardio.name, "Treadmill");
    assert.equal(cardio.minutes, 20);
    assert.equal(cardio.incline, 4.5);
    assert.equal(cardio.level, 4.5);
  });

  it("strips speed / incline labels from treadmill names", () => {
    const cardio = parseCardioLine(
      "Treadmill incline - lvl 15, speed 2.7 , 11mins",
    );
    assert.ok(cardio);
    assert.equal(cardio.name, "Treadmill");
    assert.equal(cardio.minutes, 11);
    assert.equal(cardio.level, 15);
  });

  it("normalizes stairmaster spelling and leftover lvl fragments", () => {
    const cardio = parseCardioLine("Stairmasters - lvl2 2mins , lvl8 25min");
    assert.ok(cardio);
    assert.equal(cardio.name, "Stair Master");
    assert.equal(cardio.minutes, 27);
  });

  it("parses mm:ss duration before mins (25:09mins)", () => {
    const cardio = parseCardioLine(
      "Stair master - lvl2 2mins, lvl8 25:09mins",
    );
    assert.ok(cardio);
    assert.equal(cardio.name, "Stair Master");
    assert.ok(Math.abs(cardio.minutes - (2 + 25 + 9 / 60)) < 0.01);
  });

  it("maps Tier A word-order twins onto canonicals", () => {
    assert.equal(
      cleanExerciseName("overhead cable ext", 40),
      "Cable Overhead Extension",
    );
    assert.equal(
      cleanExerciseName("db overhead ext", 80),
      "Dumbbell Overhead Extension",
    );
    assert.equal(cleanExerciseName("bar cable curl", 70), "Cable Bar Curl");
    assert.equal(cleanExerciseName("played lunges", 90), "Plated Lunge");
    assert.equal(
      cleanExerciseName("cable side raise", 15),
      "Cable Lateral Raise",
    );
  });
});

describe("workoutParser pause details", () => {
  it("tolerates spaces around the pause colon", () => {
    const exercise = parseExerciseLine("Bench Press 135lbs - 6 : 2, 5: 3");
    assert.deepEqual(setText(exercise), ["6:2", "5:3"]);
    assert.equal(hasPausedSet(exercise.sets), true);
  });

  it("repeats a paused set with multiply notation", () => {
    const exercise = parseExerciseLine("Bench Press 100lbs - 6:2x2");
    assert.deepEqual(setText(exercise), ["6:2", "6:2"]);
  });

  it("keeps two-digit pauses on lifts as reps", () => {
    assert.deepEqual(
      setText(parseExerciseLine("Bench Press 135lbs - 12:10")),
      ["12:10"],
    );
    assert.deepEqual(setText(parseExerciseLine("Push Ups - 20:10")), ["20:10"]);
  });

  it("does not flag plain sets as paused", () => {
    const exercise = parseExerciseLine("Bench Press 135lbs - 8 8");
    assert.equal(hasPausedSet(exercise.sets), false);
  });
});

describe("workoutParser colon durations", () => {
  it("reads bare clock values on timed exercises as minutes", () => {
    for (const [line, name, minutes] of [
      ["Treadmill - 12:00", "Treadmill", 12],
      ["Treadmill 12:00", "Treadmill", 12],
      ["treadmill , 12:00", "Treadmill", 12],
      ["Plank - 1:30", "Plank", 1.5],
      ["Plank - 1:30 1:30", "Plank", 3],
      ["Stair Master - 25:09", "Stair Master", 25.15],
    ]) {
      assert.equal(parseExerciseLine(line), null, line);
      const [entry] = parseWorkoutDescription(line);
      assert.equal(entry.name, name, line);
      assert.equal(entry.sets.length, 1, line);
      assert.equal(entry.sets[0].unit, "min", line);
      assert.ok(Math.abs(entry.minutes - minutes) < 0.01, line);
    }
  });

  it("keeps unit-labelled clock durations", () => {
    assert.equal(parseCardioLine("Treadmill - 12:00 mins").minutes, 12);
    assert.equal(parseCardioLine("Plank 1:30 min").minutes, 1.5);
  });

  it("treats zero-padded clock values as durations", () => {
    const [entry] = parseWorkoutDescription("Sled Push - 2:00");
    assert.equal(entry.sets[0].unit, "min");
    assert.equal(entry.minutes, 2);
  });

  it("ignores a time of day in free text", () => {
    assert.deepEqual(parseWorkoutDescription("Workout at 12:00"), []);
    assert.deepEqual(parseWorkoutDescription("12:00"), []);
  });
});

describe("workoutParser comma separators", () => {
  it("strips trailing commas when normalizing names", () => {
    assert.equal(cleanExerciseName("treadmill ,"), "Treadmill");
    assert.equal(cleanExerciseName("bench press,"), "Bench Press");
    assert.equal(cleanExerciseName("new lift , ,"), "New Lift");
  });

  it("accepts a comma between the name and reps or weight", () => {
    for (const [line, name, reps] of [
      ["Pull Ups, 10 8", "Pull-Ups", [10, 8]],
      ["Pull Ups , - 10 8", "Pull-Ups", [10, 8]],
      ["Bench Press, 135lbs - 10 8", "Bench Press", [10, 8]],
      ["Bench Press 135lbs, 10 8", "Bench Press", [10, 8]],
      ["Bench Press 135lbs - 10, 8,", "Bench Press", [10, 8]],
      ["Pull Ups , 6:2", "Pull-Ups", [8]],
    ]) {
      const exercise = parseExerciseLine(line);
      assert.ok(exercise, line);
      assert.equal(exercise.name, name, line);
      assert.deepEqual(setReps(exercise), reps, line);
    }
  });

  it("strips the comma before cardio time", () => {
    const cardio = parseCardioLine("treadmill , 20 min");
    assert.equal(cardio.name, "Treadmill");
    assert.equal(cardio.minutes, 20);
  });
});

describe("Workout model pause storage", () => {
  it("stores repSegments only on paused sets", async () => {
    const { default: Workout } = await import("../models/workout.model.js");
    const exercises = parseWorkoutDescription("Assisted Dips 50lbs - 8 6:2");
    const doc = new Workout({
      entryId: "64b000000000000000000000",
      userId: "u",
      title: "Push",
      exercises,
      totalVolume: exercises[0].totalVolume,
      workoutDate: new Date(),
    }).toObject();
    const [plain, paused] = doc.exercises[0].sets;
    assert.equal(plain.repSegments, undefined);
    assert.deepEqual(paused.repSegments, [6, 2]);
    assert.equal(paused.reps, 8);
  });
});
