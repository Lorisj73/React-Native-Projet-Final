/**
 * Zustand store for workout session management
 * Centralizes all workout-related state and actions
 */

import type {
    SessionState,
    WorkoutComments,
    WorkoutExercise,
} from "@/hooks/workout/types";
import { COUNTDOWN_SECONDS } from "@/hooks/workout/types";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

export type SessionType = "standard" | "amrap" | "hiit" | "emom";

interface WorkoutState {
  // Session configuration
  sessionType: SessionType;
  sessionId: number | null;
  exercises: WorkoutExercise[];

  // Core session state
  state: SessionState;

  // Repetition tracking
  currentReps: number;
  targetReps: number;

  // Summary metrics
  totalActiveSeconds: number;
  totalSetsCompleted: number;
  sessionStartAt: number | null;
  sessionEndAt: number | null;
  workoutHistoryId: number | null;

  // Comments
  comments: WorkoutComments;

  // Streak tracking
  streak: number;
  lastCompletedDate: string | null;

  // Loading states
  progressLoaded: boolean;
  streakLoaded: boolean;
  isTimerRunning: boolean;

  // AMRAP specific (As Many Rounds As Possible)
  amrapTimeLimit: number; // Total time in seconds for AMRAP
  amrapRoundsCompleted: number;

  // HIIT specific (High-Intensity Interval Training)
  hiitWorkSeconds: number; // Work interval duration
  hiitRestSeconds: number; // Rest interval duration
  hiitTotalRounds: number; // Total number of work/rest cycles
  hiitCurrentRound: number;

  // EMOM specific (Every Minute On the Minute)
  emomIntervalSeconds: number; // Interval duration (typically 60s)
  emomTotalRounds: number;
  emomCurrentRound: number;
  emomRoundStartTime: number | null; // Track when current round started
  emomAutoRepDetection: boolean; // Enable automatic rep counting via accelerometer
}

interface WorkoutActions {
  // Session management
  setSessionType: (type: SessionType) => void;
  setSessionId: (id: number | null) => void;
  setExercises: (exercises: WorkoutExercise[]) => void;

  // Session type configuration
  configureAMRAP: (timeLimitSeconds: number) => void;
  configureHIIT: (
    workSeconds: number,
    restSeconds: number,
    totalRounds: number,
  ) => void;
  configureEMOM: (intervalSeconds: number, totalRounds: number) => void;
  setEMOMAutoRepDetection: (enabled: boolean) => void;

  // Phase transitions
  startWorkout: () => void;
  startCountdown: () => void;
  startSet: () => void;
  completeSet: () => void;
  skipRest: () => void;
  pauseWorkout: () => void;
  resumeWorkout: () => void;
  finishWorkout: () => void;
  resetWorkout: () => void;

  // Timer updates
  tick: () => void;
  setTimerRunning: (running: boolean) => void;

  // Reps management
  incrementReps: () => void;
  decrementReps: () => void;
  setTargetReps: (reps: number) => void;
  resetReps: () => void;

  // Comments
  setGlobalComment: (comment: string) => void;
  setExerciseComment: (exerciseName: string, comment: string) => void;

  // Streak management
  setStreak: (streak: number) => void;
  setLastCompletedDate: (date: string | null) => void;
  resetStreak: () => void;

  // Metrics
  incrementTotalActiveSeconds: () => void;
  incrementTotalSetsCompleted: () => void;
  setSessionStartAt: (timestamp: number) => void;
  setSessionEndAt: (timestamp: number) => void;
  setWorkoutHistoryId: (id: number) => void;

  // Loading states
  setProgressLoaded: (loaded: boolean) => void;
  setStreakLoaded: (loaded: boolean) => void;

  // State updates
  updateState: (updates: Partial<SessionState>) => void;
  setCompletedExercises: (indexes: number[]) => void;
}

type WorkoutStore = WorkoutState & WorkoutActions;

const initialState: WorkoutState = {
  sessionType: "standard",
  sessionId: null,
  exercises: [],

  state: {
    phase: "idle",
    currentSet: 0,
    activeSeconds: 0,
    restSecondsRemaining: 0,
    countdownRemaining: 0,
    currentExerciseIndex: 0,
    completedExerciseIndexes: [],
  },

  currentReps: 0,
  targetReps: 0,

  totalActiveSeconds: 0,
  totalSetsCompleted: 0,
  sessionStartAt: null,
  sessionEndAt: null,
  workoutHistoryId: null,

  comments: {
    globalComment: "",
    exerciseComments: {},
  },

  streak: 0,
  lastCompletedDate: null,

  progressLoaded: false,
  streakLoaded: false,
  isTimerRunning: false,

  // AMRAP defaults
  amrapTimeLimit: 600, // 10 minutes default
  amrapRoundsCompleted: 0,

  // HIIT defaults
  hiitWorkSeconds: 30,
  hiitRestSeconds: 15,
  hiitTotalRounds: 8,
  hiitCurrentRound: 0,

  // EMOM defaults
  emomIntervalSeconds: 60,
  emomTotalRounds: 10,
  emomCurrentRound: 0,
  emomRoundStartTime: null,
  emomAutoRepDetection: false,
};

export const useWorkoutStore = create<WorkoutStore>()(
  immer((set) => ({
    ...initialState,

    // Session management
    setSessionType: (type) =>
      set((state) => {
        state.sessionType = type;
      }),
    setSessionId: (id) =>
      set((state) => {
        state.sessionId = id;
      }),
    setExercises: (exercises) =>
      set((state) => {
        state.exercises = exercises;
      }),

    // Session type configuration
    configureAMRAP: (timeLimitSeconds) =>
      set((state) => {
        state.sessionType = "amrap";
        state.amrapTimeLimit = timeLimitSeconds;
        state.amrapRoundsCompleted = 0;
      }),

    configureHIIT: (workSeconds, restSeconds, totalRounds) =>
      set((state) => {
        state.sessionType = "hiit";
        state.hiitWorkSeconds = workSeconds;
        state.hiitRestSeconds = restSeconds;
        state.hiitTotalRounds = totalRounds;
        state.hiitCurrentRound = 0;
      }),

    configureEMOM: (intervalSeconds, totalRounds) =>
      set((state) => {
        state.sessionType = "emom";
        state.emomIntervalSeconds = intervalSeconds;
        state.emomTotalRounds = totalRounds;
        state.emomCurrentRound = 0;
        state.emomRoundStartTime = null;
      }),

    setEMOMAutoRepDetection: (enabled) =>
      set((state) => {
        state.emomAutoRepDetection = enabled;
      }),

    // Phase transitions
    startWorkout: () =>
      set((state) => {
        state.state.phase = "countdown";
        state.state.countdownRemaining = COUNTDOWN_SECONDS;
        state.sessionStartAt = Date.now();

        // Initialize session-type specific counters
        if (state.sessionType === "amrap") {
          state.amrapRoundsCompleted = 0;
        } else if (state.sessionType === "hiit") {
          state.hiitCurrentRound = 1;
        } else if (state.sessionType === "emom") {
          state.emomCurrentRound = 1;
          state.emomRoundStartTime = null;
        }
      }),

    startCountdown: () =>
      set((state) => {
        state.state.phase = "countdown";
        state.state.countdownRemaining = COUNTDOWN_SECONDS;
      }),

    startSet: () =>
      set((state) => {
        state.state.phase = "active";
        state.state.currentSet += 1;
        state.state.activeSeconds = 0;
        state.currentReps = 0;
      }),

    completeSet: () =>
      set((state) => {
        state.totalSetsCompleted += 1;

        // Handle session-type specific logic
        if (state.sessionType === "amrap") {
          // AMRAP: cycle through exercises, track rounds
          const isLastExercise =
            state.state.currentExerciseIndex === state.exercises.length - 1;

          if (isLastExercise) {
            // Completed one full round
            state.amrapRoundsCompleted += 1;
            state.state.currentExerciseIndex = 0;
            state.state.currentSet = 0;
          } else {
            // Move to next exercise
            state.state.currentExerciseIndex += 1;
            state.state.currentSet = 0;
          }

          // No rest in AMRAP - go straight to countdown
          state.state.phase = "countdown";
          state.state.countdownRemaining = COUNTDOWN_SECONDS;
        } else if (state.sessionType === "hiit") {
          // HIIT: fixed work/rest intervals
          if (state.hiitCurrentRound >= state.hiitTotalRounds) {
            state.state.phase = "finished";
            state.sessionEndAt = Date.now();
          } else {
            // Move to rest period
            state.state.phase = "rest";
            state.state.restSecondsRemaining = state.hiitRestSeconds;
          }
        } else if (state.sessionType === "emom") {
          // EMOM: wait for next minute interval
          const elapsed = state.sessionStartAt
            ? (Date.now() - state.sessionStartAt) / 1000
            : 0;
          const currentInterval =
            Math.floor(elapsed / state.emomIntervalSeconds) + 1;
          const nextIntervalStart = currentInterval * state.emomIntervalSeconds;
          const timeUntilNext = Math.max(
            0,
            Math.floor(nextIntervalStart - elapsed),
          );

          if (state.emomCurrentRound >= state.emomTotalRounds) {
            state.state.phase = "finished";
            state.sessionEndAt = Date.now();
          } else {
            // Rest until next interval
            state.state.phase = "rest";
            state.state.restSecondsRemaining = timeUntilNext;
          }
        } else {
          // Standard mode: original logic
          const currentExercise =
            state.exercises[state.state.currentExerciseIndex];
          if (!currentExercise) return;

          const isLastSet = state.state.currentSet === currentExercise.sets;
          const isLastExercise =
            state.state.currentExerciseIndex === state.exercises.length - 1;

          if (isLastSet) {
            // Finished all sets for this exercise
            if (
              !state.state.completedExerciseIndexes.includes(
                state.state.currentExerciseIndex,
              )
            ) {
              state.state.completedExerciseIndexes.push(
                state.state.currentExerciseIndex,
              );
            }

            if (isLastExercise) {
              // Finished entire workout
              state.state.phase = "finished";
              state.sessionEndAt = Date.now();
            } else {
              // Move to long rest before next exercise
              state.state.phase = "longRest";
              state.state.restSecondsRemaining =
                currentExercise.longRestSeconds;
            }
          } else {
            // More sets remaining for this exercise
            state.state.phase = "rest";
            state.state.restSecondsRemaining =
              currentExercise.standardRestSeconds;
          }
        }
      }),

    skipRest: () =>
      set((state) => {
        if (state.state.phase === "rest") {
          // Start next set of same exercise
          state.state.phase = "countdown";
          state.state.countdownRemaining = COUNTDOWN_SECONDS;
        } else if (state.state.phase === "longRest") {
          // Move to next exercise
          state.state.currentExerciseIndex += 1;
          state.state.currentSet = 0;
          state.state.phase = "countdown";
          state.state.countdownRemaining = COUNTDOWN_SECONDS;
        }
      }),

    pauseWorkout: () =>
      set((state) => {
        if (state.state.phase !== "idle" && state.state.phase !== "finished") {
          state.state.pausedPhase = state.state.phase;
          state.state.pausedTime =
            state.state.phase === "active"
              ? state.state.activeSeconds
              : state.state.restSecondsRemaining;
          state.state.phase = "paused";
        }
      }),

    resumeWorkout: () =>
      set((state) => {
        if (state.state.phase === "paused" && state.state.pausedPhase) {
          state.state.phase = state.state.pausedPhase;
          if (state.state.pausedTime !== undefined) {
            if (state.state.phase === "active") {
              state.state.activeSeconds = state.state.pausedTime;
            } else if (
              state.state.phase === "rest" ||
              state.state.phase === "longRest"
            ) {
              state.state.restSecondsRemaining = state.state.pausedTime;
            }
          }
          state.state.pausedPhase = undefined;
          state.state.pausedTime = undefined;
        }
      }),

    finishWorkout: () =>
      set((state) => {
        state.state.phase = "finished";
        state.sessionEndAt = Date.now();
      }),

    resetWorkout: () =>
      set((state) => {
        Object.assign(state, initialState);
      }),

    // Timer updates
    tick: () =>
      set((state) => {
        if (state.state.phase === "countdown") {
          state.state.countdownRemaining -= 1;
          if (state.state.countdownRemaining <= 0) {
            state.state.phase = "active";
            state.state.currentSet += 1;
            state.state.activeSeconds = 0;
            state.currentReps = 0;

            // EMOM: track round start time
            if (state.sessionType === "emom" && !state.emomRoundStartTime) {
              state.emomRoundStartTime = Date.now();
            }
          }
        } else if (state.state.phase === "active") {
          state.state.activeSeconds += 1;
          state.totalActiveSeconds += 1;

          // AMRAP: check time limit
          if (state.sessionType === "amrap") {
            if (state.totalActiveSeconds >= state.amrapTimeLimit) {
              state.state.phase = "finished";
              state.sessionEndAt = Date.now();
            }
          }

          // HIIT: auto-advance after work interval
          if (state.sessionType === "hiit") {
            if (state.state.activeSeconds >= state.hiitWorkSeconds) {
              // Automatically complete the set and move to rest
              if (state.hiitCurrentRound >= state.hiitTotalRounds) {
                state.state.phase = "finished";
                state.sessionEndAt = Date.now();
              } else {
                state.state.phase = "rest";
                state.state.restSecondsRemaining = state.hiitRestSeconds;
                state.totalSetsCompleted += 1;
              }
            }
          }
        } else if (
          state.state.phase === "rest" ||
          state.state.phase === "longRest"
        ) {
          state.state.restSecondsRemaining -= 1;
          if (state.state.restSecondsRemaining <= 0) {
            if (state.sessionType === "hiit") {
              // HIIT: start next round
              state.hiitCurrentRound += 1;
              if (state.hiitCurrentRound > state.hiitTotalRounds) {
                state.state.phase = "finished";
                state.sessionEndAt = Date.now();
              } else {
                state.state.phase = "countdown";
                state.state.countdownRemaining = COUNTDOWN_SECONDS;
              }
            } else if (state.sessionType === "emom") {
              // EMOM: start next round
              state.emomCurrentRound += 1;
              state.emomRoundStartTime = null;
              if (state.emomCurrentRound > state.emomTotalRounds) {
                state.state.phase = "finished";
                state.sessionEndAt = Date.now();
              } else {
                state.state.phase = "countdown";
                state.state.countdownRemaining = COUNTDOWN_SECONDS;
              }
            } else if (state.state.phase === "rest") {
              // Standard: Start next set
              state.state.phase = "countdown";
              state.state.countdownRemaining = COUNTDOWN_SECONDS;
            } else {
              // Standard: Move to next exercise
              state.state.currentExerciseIndex += 1;
              state.state.currentSet = 0;
              state.state.phase = "countdown";
              state.state.countdownRemaining = COUNTDOWN_SECONDS;
            }
          }
        }
      }),

    setTimerRunning: (running) =>
      set((state) => {
        state.isTimerRunning = running;
      }),

    // Reps management
    incrementReps: () =>
      set((state) => {
        state.currentReps += 1;
      }),
    decrementReps: () =>
      set((state) => {
        if (state.currentReps > 0) state.currentReps -= 1;
      }),
    setTargetReps: (reps) =>
      set((state) => {
        state.targetReps = reps;
      }),
    resetReps: () =>
      set((state) => {
        state.currentReps = 0;
        state.targetReps = 0;
      }),

    // Comments
    setGlobalComment: (comment) =>
      set((state) => {
        state.comments.globalComment = comment;
      }),
    setExerciseComment: (exerciseName, comment) =>
      set((state) => {
        state.comments.exerciseComments[exerciseName] = comment;
      }),

    // Streak management
    setStreak: (streak) =>
      set((state) => {
        state.streak = streak;
      }),
    setLastCompletedDate: (date) =>
      set((state) => {
        state.lastCompletedDate = date;
      }),
    resetStreak: () =>
      set((state) => {
        state.streak = 0;
        state.lastCompletedDate = null;
      }),

    // Metrics
    incrementTotalActiveSeconds: () =>
      set((state) => {
        state.totalActiveSeconds += 1;
      }),
    incrementTotalSetsCompleted: () =>
      set((state) => {
        state.totalSetsCompleted += 1;
      }),
    setSessionStartAt: (timestamp) =>
      set((state) => {
        state.sessionStartAt = timestamp;
      }),
    setSessionEndAt: (timestamp) =>
      set((state) => {
        state.sessionEndAt = timestamp;
      }),
    setWorkoutHistoryId: (id) =>
      set((state) => {
        state.workoutHistoryId = id;
      }),

    // Loading states
    setProgressLoaded: (loaded) =>
      set((state) => {
        state.progressLoaded = loaded;
      }),
    setStreakLoaded: (loaded) =>
      set((state) => {
        state.streakLoaded = loaded;
      }),

    // State updates
    updateState: (updates) =>
      set((state) => {
        Object.assign(state.state, updates);
      }),

    setCompletedExercises: (indexes) =>
      set((state) => {
        state.state.completedExerciseIndexes = indexes;
      }),
  })),
);
