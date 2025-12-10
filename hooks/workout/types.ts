/**
 * Core workout domain types & constants.
 * This file is intentionally lightweight and side-effect free.
 *
 * If you want to debug a specific date for streak logic,
 * set DEBUG_OVERRIDE_DATE to a string "YYYY-MM-DD".
 * Set it back to null to use the real current date.
 */

export type WorkoutPhase =
  | "idle"
  | "countdown"
  | "active"
  | "rest"
  | "longRest"
  | "finished"
  | "paused";

export type ExerciseMode = "repetition" | "time";

export type WorkoutExercise = {
  name: string;
  /**
   * Exercise mode: "repetition" for count-based, "time" for duration-based
   */
  mode: ExerciseMode;
  /**
   * Number of working sets for the exercise.
   */
  sets: number;
  /**
   * For repetition mode: number of repetitions per set (e.g., 10 push-ups per set)
   * For time mode: not used
   */
  repetitionsPerSet?: number;
  /**
   * For time mode: duration in seconds for each set
   * For repetition mode: not used (user performs reps manually)
   */
  timePerSet?: number;
  /**
   * Rest (in seconds) between sets of the SAME exercise.
   */
  standardRestSeconds: number;
  /**
   * Rest (in seconds) after the LAST set of an exercise
   * before moving to the next exercise.
   */
  longRestSeconds: number;
};

export type CustomExerciseSettings = {
  mode: ExerciseMode;
  sets: number;
  repetitionsPerSet?: number;
  timePerSet?: number;
  standardRestSeconds: number;
  longRestSeconds: number;
};

export type SessionState = {
  phase: WorkoutPhase;
  currentSet: number;
  activeSeconds: number;
  restSecondsRemaining: number;
  /**
   * Remaining seconds in countdown (only meaningful during "countdown" phase).
   */
  countdownRemaining: number;
  currentExerciseIndex: number;
  completedExerciseIndexes: number[];
  pausedPhase?: WorkoutPhase;
  pausedTime?: number;
};

/**
 * Single source of truth for the workout plan of the day.
 * Later this can be replaced by dynamic loading or user configuration.
 */
export const EXERCISES: readonly WorkoutExercise[] = [
  { name: "Tractions (barre)", mode: "repetition", sets: 3, repetitionsPerSet: 10, standardRestSeconds: 90, longRestSeconds: 180 },
  { name: "Pompes classiques", mode: "repetition", sets: 3, repetitionsPerSet: 10, standardRestSeconds: 90, longRestSeconds: 180 },
  { name: "Roue abdominale (Ab wheel rollouts)", mode: "repetition", sets: 3, repetitionsPerSet: 10, standardRestSeconds: 90, longRestSeconds: 180 },
  { name: "Relevés de genoux suspendu (à la barre)", mode: "repetition", sets: 3, repetitionsPerSet: 10, standardRestSeconds: 90, longRestSeconds: 180 },
] as const;

/**
 * Minimum active seconds before user can advance a set.
 */
export const ACTIVE_MIN_SECONDS_BEFORE_ACTION = 10;
/**
 * Seconds for pre-start countdown (with haptics each tick).
 */
export const COUNTDOWN_SECONDS = 3;

/**
 * Storage keys & prefixes.
 */
export const STORAGE_KEY_PREFIX = "DAILY_WORKOUT_";
export const STREAK_KEY = "WORKOUT_STREAK";
export const LAST_DONE_KEY = "WORKOUT_LAST_DONE_DATE";
export const COMMENTS_KEY_PREFIX = "WORKOUT_COMMENTS_";

/**
 * Date override disabled (kept only for API compatibility).
 */
export const DEBUG_OVERRIDE_DATE: string | null = null;

/**
 * Returns today's date as YYYY-MM-DD.
 */
export const getTodayString = (): string => {
  if (DEBUG_OVERRIDE_DATE) return DEBUG_OVERRIDE_DATE;
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * Given a YYYY-MM-DD string, return the storage key for the daily workout completion.
 */
export const dateKeyFromYMD = (ymd: string) => `${STORAGE_KEY_PREFIX}${ymd}`;

/**
 * Storage key for today's workout completion list.
 */
export const todayKey = () => dateKeyFromYMD(getTodayString());

/**
 * Storage key for today's workout comments.
 */
export const todayCommentsKey = () => `${COMMENTS_KEY_PREFIX}${getTodayString()}`;

export type WorkoutComments = {
  globalComment: string;
  exerciseComments: Record<string, string>;
};

/**
 * Whether `last` (YYYY-MM-DD) is exactly yesterday relative to `today` (YYYY-MM-DD).
 */
export const isYesterday = (last: string, today: string) => {
  const [ty, tm, td] = today.split("-").map(Number);
  const [ly, lm, ld] = last.split("-").map(Number);
  const tdDate = new Date(ty, tm - 1, td);
  const yDate = new Date(ly, lm - 1, ld);
  const diff = tdDate.getTime() - yDate.getTime();
  return diff === 24 * 60 * 60 * 1000;
};
