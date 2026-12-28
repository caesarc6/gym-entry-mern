import { formatSetReps } from "./workoutParser.js";

export const RECENT_EXERCISE_LIMIT = 10;

export const exerciseNameKey = (name) => String(name || "").trim().toLowerCase();

const timeOf = (value) => {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

export const toExercisePoint = (workout, exercise) => {
  const sets = Array.isArray(exercise.sets) ? exercise.sets.filter(Boolean) : [];
  const unit = sets.find((set) => set.unit)?.unit || "lbs";
  return {
    date: workout.workoutDate,
    weight: Number(exercise.maxWeight) || 0,
    reps: Number(exercise.totalReps) || 0,
    volume: Number(exercise.totalVolume) || 0,
    sets: sets.length,
    setReps: sets.map((set) => Number(set.reps) || 0),
    // Same order as setReps; keeps pauses inside a set ("6:2").
    setLabels: sets.map(formatSetReps),
    unit,
    workoutId: workout._id,
    entryId: workout.entryId ? String(workout.entryId) : null,
    title: workout.title || "Workout",
  };
};

/**
 * Same ranking as the personal-record maxWeight slot: heaviest weight, then
 * the most recent session. Unweighted exercises fall back to the maxReps
 * ranking: most total reps, then the most recent session.
 */
export const pickStrongestLift = (points) => {
  let best = null;
  for (const point of points) {
    if (!best) {
      best = point;
      continue;
    }
    const weighted = point.weight > 0 || best.weight > 0;
    const diff = weighted ? point.weight - best.weight : point.reps - best.reps;
    if (diff > 0 || (diff === 0 && timeOf(point.date) > timeOf(best.date))) {
      best = point;
    }
  }
  return best;
};

export const summarizeExerciseProgress = (exercise, points, startDate) => {
  const sorted = [...points].sort((a, b) => timeOf(a.date) - timeOf(b.date));
  const start = timeOf(startDate);
  const dataPoints = sorted.filter((point) => timeOf(point.date) >= start);
  const progress = {
    exercise,
    dataPoints,
    strongest: pickStrongestLift(sorted),
    recent: sorted.slice(-RECENT_EXERCISE_LIMIT).reverse(),
    maxWeight: 0,
    maxVolume: 0,
    maxReps: 0,
  };
  dataPoints.forEach((point) => {
    if (point.weight > progress.maxWeight) progress.maxWeight = point.weight;
    if (point.volume > progress.maxVolume) progress.maxVolume = point.volume;
    if (point.reps > progress.maxReps) progress.maxReps = point.reps;
  });
  return progress;
};
