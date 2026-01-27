/**
 * Barrel exports for workout-related hooks, types, and helpers.
 * This keeps import sites clean:
 * import { useWorkoutSession, EXERCISES, WorkoutPhase } from "@/hooks/workout";
 */

export { useWorkoutSession } from "./use-workout-session";
export { useWorkoutSessionWithStore } from "./use-workout-session-store";

export type {
    CustomExerciseSettings,
    ExerciseMode,
    SessionState,
    WorkoutExercise,
    WorkoutPhase
} from "./types";

export {
    ACTIVE_MIN_SECONDS_BEFORE_ACTION,
    COMMENTS_KEY_PREFIX,
    DEBUG_OVERRIDE_DATE,
    EXERCISES,
    LAST_DONE_KEY,
    STORAGE_KEY_PREFIX,
    STREAK_KEY,
    dateKeyFromYMD,
    getTodayString,
    isYesterday,
    todayCommentsKey,
    todayKey
} from "./types";

export {
    clearTodayProgress,
    loadCommentsForDate,
    loadDailyProgress,
    loadStreak,
    saveCommentsForDate,
    saveDailyProgress,
    updateStreakOnCompletion
} from "./persistence";
export type { WorkoutComments } from "./types";

// Re-export motion detection functionality (anti-cheat removed for simpler testing)
export { useMotionDetection } from "../sensors";
export type { MotionDetectionConfig, MotionState } from "../sensors";

// Re-export rest day settings functionality
export { useRestDaySettings } from "../use-rest-day-settings";
export type { DayOfWeek } from "../use-rest-day-settings";

// Re-export cold streak functionality
export { useColdStreak } from "../use-cold-streak";
export type { ColdStreakData } from "../use-cold-streak";

// Re-export exercise customization functionality
export { useExerciseCustomization } from "../use-exercise-customization";
export type { EnhancedCustomExercise } from "../use-exercise-customization";

