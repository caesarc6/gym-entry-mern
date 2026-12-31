import { formatSetReps } from "./workoutParser.js";

const timeOf = (value) => {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const featuredExercise = (exercises) => {
  const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
  if (list.length === 0) return null;
  return [...list].sort((a, b) => {
    const weightDiff = (Number(b.maxWeight) || 0) - (Number(a.maxWeight) || 0);
    if (weightDiff !== 0) return weightDiff;
    return (Number(b.totalReps) || 0) - (Number(a.totalReps) || 0);
  })[0];
};

/** One progress point per session of a searched workout title. */
export const workoutSessionPoint = (workout) => {
  const exercise = featuredExercise(workout?.exercises);
  const sets = Array.isArray(exercise?.sets) ? exercise.sets.filter(Boolean) : [];
  const unit = sets.find((set) => set?.unit)?.unit || "lbs";
  const weight = Number(exercise?.maxWeight) || 0;
  const setLabels = sets.map(formatSetReps);
  return {
    date: workout?.workoutDate,
    entryId: workout?.entryId ? String(workout.entryId) : "",
    title: workout?.title || "Workout",
    exerciseName: exercise?.name || "",
    weight,
    unit: unit === "kg" ? "kg" : unit === "min" ? "min" : "lbs",
    sets: sets.length,
    setLabels,
    value: weight > 0 ? weight : Number(exercise?.totalReps) || 0,
  };
};

/** Chart point for one session of a searched exercise. */
export const exerciseChartPoint = (point, exerciseName = "") => ({
  date: point?.date,
  entryId: point?.entryId ? String(point.entryId) : "",
  title: point?.title || "",
  exerciseName: exerciseName || point?.title || "",
  weight: Number(point?.weight) || 0,
  unit: point?.unit === "kg" ? "kg" : point?.unit === "min" ? "min" : "lbs",
  sets: Number(point?.sets) || 0,
  setLabels: Array.isArray(point?.setLabels) ? point.setLabels : [],
  value:
    Number(point?.weight) > 0 ? Number(point.weight) : Number(point?.reps) || 0,
});

export const formatWorkoutPointPopup = (point) => {
  if (!point) return { title: "", subtitle: "" };
  const unit = point.unit === "kg" ? "kg" : point.unit === "min" ? "min" : "lbs";
  const title =
    point.weight > 0
      ? `${point.weight} ${unit}`
      : point.setLabels?.length
        ? `${point.setLabels.join(", ")} reps`
        : "Workout";
  const reps =
    point.weight > 0 && point.setLabels?.length
      ? `${point.setLabels.join(", ")} reps`
      : "";
  const sets =
    point.sets > 0 ? `${point.sets} set${point.sets === 1 ? "" : "s"}` : "";
  const date = formatPointDate(point.date);
  return {
    title,
    subtitle: [point.exerciseName, reps, sets, date].filter(Boolean).join(" · "),
  };
};

export const formatPointDate = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export const sortWorkoutPoints = (points) =>
  [...(points || [])].sort((a, b) => timeOf(a.date) - timeOf(b.date));
