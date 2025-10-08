/**
 * Barrel exports for workout-related hooks, types, and helpers.
 * This keeps import sites clean:
 * import { useWorkoutSession, EXERCISES, WorkoutPhase } from "@/hooks/workout";
 */

export { useWorkoutSession } from "./use-workout-session";

export type {
  WorkoutPhase,
  WorkoutExercise,
  SessionState,
  ExerciseMode,
  CustomExerciseSettings,
} from "./types";

export {
  EXERCISES,
  ACTIVE_MIN_SECONDS_BEFORE_ACTION,
  DEBUG_OVERRIDE_DATE,
  STORAGE_KEY_PREFIX,
  STREAK_KEY,
  LAST_DONE_KEY,
  getTodayString,
  todayKey,
  dateKeyFromYMD,
  isYesterday,
} from "./types";

export {
  loadDailyProgress,
  saveDailyProgress,
  loadStreak,
  updateStreakOnCompletion,
  clearTodayProgress,
} from "./persistence";

// Re-export anti-cheat and motion detection functionality
export { useMotionDetection, useAntiCheat } from "../sensors";
export type { MotionDetectionConfig, MotionState, CheatEvent, AntiCheatState } from "../sensors";

// Re-export rest day settings functionality
export { useRestDaySettings } from "../use-rest-day-settings";
export type { DayOfWeek } from "../use-rest-day-settings";

// Re-export cold streak functionality
export { useColdStreak } from "../use-cold-streak";
export type { ColdStreakData } from "../use-cold-streak";

// Re-export exercise customization functionality
export { useExerciseCustomization } from "../use-exercise-customization";
export type { EnhancedCustomExercise } from "../use-exercise-customization";
