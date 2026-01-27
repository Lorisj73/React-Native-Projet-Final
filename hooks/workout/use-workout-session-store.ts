/**
 * Workout session hook that uses Zustand store
 * Provides the same API as the old useWorkoutSession but with global state management
 */

import { useSettingsStore, useWorkoutStore } from "@/store";
import {
    impactAsync,
    ImpactFeedbackStyle,
    notificationAsync,
    NotificationFeedbackType,
} from "expo-haptics";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useColdStreak } from "../use-cold-streak";
import {
    clearTodayProgress,
    loadCommentsForDate,
    loadDailyProgress,
    loadStreak,
    saveCommentsForDate,
    saveDailyProgress,
    saveWorkoutHistory,
    updateStreakOnCompletion,
    updateWorkoutHistory
} from "./persistence";
import { EXERCISES, type WorkoutExercise } from "./types";

export interface UseWorkoutSessionOptions {
  exercises?: readonly WorkoutExercise[];
  sessionType?: "standard" | "amrap" | "hiit" | "emom";
  sessionId?: number;
}

/**
 * Main workout session hook with Zustand integration
 */
export function useWorkoutSessionWithStore(
  options: UseWorkoutSessionOptions = {},
) {
  const {
    exercises: customExercises,
    sessionType = "standard",
    sessionId = null,
  } = options;

  const CURRENT_EXERCISES = customExercises ?? EXERCISES;

  // Zustand stores
  const workoutStore = useWorkoutStore();
  const settingsStore = useSettingsStore();
  const coldStreak = useColdStreak();

  const intervalRef = useRef<number | null>(null);

  // Initialize exercises and session type in store
  useEffect(() => {
    workoutStore.setExercises([...CURRENT_EXERCISES]);
    workoutStore.setSessionType(sessionType);
    workoutStore.setSessionId(sessionId);
  }, [CURRENT_EXERCISES, sessionType, sessionId]);

  // Load initial data
  useEffect(() => {
    let mounted = true;

    (async () => {
      // Load progress
      const indexes = await loadDailyProgress();
      if (!mounted) return;

      if (indexes.length === CURRENT_EXERCISES.length) {
        workoutStore.updateState({
          phase: "finished",
          completedExerciseIndexes: indexes,
          currentExerciseIndex: CURRENT_EXERCISES.length - 1,
        });
      } else {
        workoutStore.setCompletedExercises(indexes);
        workoutStore.updateState({
          currentExerciseIndex: indexes.length,
        });
      }
      workoutStore.setProgressLoaded(true);

      // Load comments
      const loadedComments = await loadCommentsForDate();
      if (!mounted) return;
      workoutStore.setGlobalComment(loadedComments.globalComment);
      Object.entries(loadedComments.exerciseComments).forEach(
        ([name, comment]) => {
          workoutStore.setExerciseComment(name, comment);
        },
      );

      // Load streak
      const { streak, lastCompletedDate } = await loadStreak(
        settingsStore.restDaySettings.restDay as
          | 0
          | 1
          | 2
          | 3
          | 4
          | 5
          | 6
          | null,
        settingsStore.restDaySettings.isEnabled,
        coldStreak.useStreakRestore,
      );
      if (!mounted) return;
      workoutStore.setStreak(streak);
      workoutStore.setLastCompletedDate(lastCompletedDate);
      workoutStore.setStreakLoaded(true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Load settings on mount
  useEffect(() => {
    settingsStore.loadExerciseCustomizations();
    settingsStore.loadRestDaySettings();
    settingsStore.loadNotificationSettings();
  }, []);

  // Timer effect
  useEffect(() => {
    const { phase } = workoutStore.state;

    if (
      phase === "countdown" ||
      phase === "active" ||
      phase === "rest" ||
      phase === "longRest"
    ) {
      if (!workoutStore.isTimerRunning) {
        workoutStore.setTimerRunning(true);
        intervalRef.current = window.setInterval(() => {
          workoutStore.tick();
        }, 1000);
      }
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        workoutStore.setTimerRunning(false);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [workoutStore.state.phase]);

  // Haptic feedback for countdown
  useEffect(() => {
    if (
      workoutStore.state.phase === "countdown" &&
      workoutStore.state.countdownRemaining > 0
    ) {
      void impactAsync(ImpactFeedbackStyle.Heavy);
    }
  }, [workoutStore.state.phase, workoutStore.state.countdownRemaining]);

  // Get current exercise with customizations
  const currentExerciseBase =
    CURRENT_EXERCISES[workoutStore.state.currentExerciseIndex];
  const currentExercise = useMemo(() => {
    if (!currentExerciseBase) return null;
    const customization =
      settingsStore.exerciseCustomizations[currentExerciseBase.name];
    if (customization) {
      return { ...currentExerciseBase, ...customization };
    }
    return currentExerciseBase;
  }, [currentExerciseBase, settingsStore.exerciseCustomizations]);

  // Derived values
  const isLastSet = currentExercise
    ? workoutStore.state.currentSet === currentExercise.sets
    : false;
  const isLastExercise =
    workoutStore.state.currentExerciseIndex === CURRENT_EXERCISES.length - 1;

  const canCompleteSet = useMemo(() => {
    if (!currentExercise || workoutStore.state.phase !== "active") return false;

    if (currentExercise.mode === "repetition") {
      return workoutStore.currentReps >= workoutStore.targetReps;
    } else if (currentExercise.timePerSet) {
      return workoutStore.state.activeSeconds >= currentExercise.timePerSet;
    }
    return workoutStore.state.activeSeconds >= 10;
  }, [
    currentExercise,
    workoutStore.state.phase,
    workoutStore.state.activeSeconds,
    workoutStore.currentReps,
    workoutStore.targetReps,
  ]);

  // Actions
  const startSession = useCallback(async () => {
    const startTime = Date.now();
    workoutStore.setSessionStartAt(startTime);

    // Create workout history entry
    try {
      const historyId = await saveWorkoutHistory({
        sessionId: workoutStore.sessionId,
        completedDate: new Date().toISOString().split("T")[0],
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(startTime).toISOString(),
        totalDurationSeconds: 0,
        activeDurationSeconds: 0,
        totalSetsCompleted: 0,
      });
      workoutStore.setWorkoutHistoryId(historyId);
    } catch (error) {
      console.error("Failed to create workout history:", error);
    }

    // Initialize reps
    if (currentExercise) {
      workoutStore.setTargetReps(currentExercise.repetitionsPerSet || 10);
    }

    workoutStore.startWorkout();
  }, [currentExercise, workoutStore.sessionId]);

  const completeSet = useCallback(async () => {
    if (!canCompleteSet || !currentExercise) return;

    const finishedSetNumber = workoutStore.state.currentSet;

    // Save set to database
    // Note: Exercise ID needs to be fetched from database, skipping for now
    // if (workoutStore.workoutHistoryId !== null) {
    //   try {
    //     await saveWorkoutSet({
    //       workoutHistoryId: workoutStore.workoutHistoryId,
    //       exerciseId: currentExercise.id,
    //       setNumber: finishedSetNumber,
    //       durationSeconds: currentExercise.mode === 'time' ? workoutStore.state.activeSeconds : undefined,
    //       reps: currentExercise.mode === 'repetition' ? workoutStore.currentReps : undefined,
    //       completedAt: new Date().toISOString(),
    //     });
    //   } catch (error) {
    //     console.error('Failed to save workout set:', error);
    //   }
    // }

    // Mark exercise as completed if last set
    if (
      isLastSet &&
      !workoutStore.state.completedExerciseIndexes.includes(
        workoutStore.state.currentExerciseIndex,
      )
    ) {
      const newCompleted = [
        ...workoutStore.state.completedExerciseIndexes,
        workoutStore.state.currentExerciseIndex,
      ];
      workoutStore.setCompletedExercises(newCompleted);
      await saveDailyProgress(newCompleted);
    }

    // Haptics for completion
    void impactAsync(ImpactFeedbackStyle.Medium);

    // Complete the set in store
    workoutStore.completeSet();

    // If finished, finalize
    if (isLastSet && isLastExercise) {
      await finalizeWorkout();
    }
  }, [
    canCompleteSet,
    currentExercise,
    isLastSet,
    isLastExercise,
    workoutStore.state.currentSet,
    workoutStore.state.completedExerciseIndexes,
    workoutStore.state.currentExerciseIndex,
    workoutStore.workoutHistoryId,
    workoutStore.state.activeSeconds,
    workoutStore.currentReps,
  ]);

  const finalizeWorkout = useCallback(async () => {
    // Save comments
    if (workoutStore.workoutHistoryId !== null) {
      await saveCommentsForDate(
        workoutStore.workoutHistoryId,
        workoutStore.comments,
      );
    }

    // Update streak
    const result = await updateStreakOnCompletion(
      workoutStore.lastCompletedDate,
      workoutStore.streak,
      settingsStore.restDaySettings.restDay as 0 | 1 | 2 | 3 | 4 | 5 | 6 | null,
      settingsStore.restDaySettings.isEnabled,
      async () => {
        await coldStreak.recordWorkout();
      },
    );
    workoutStore.setStreak(result.streak);
    workoutStore.setLastCompletedDate(result.lastCompletedDate);

    // Update workout history
    if (
      workoutStore.workoutHistoryId !== null &&
      workoutStore.sessionStartAt &&
      workoutStore.sessionEndAt
    ) {
      try {
        await updateWorkoutHistory(workoutStore.workoutHistoryId, {
          endTime: new Date(workoutStore.sessionEndAt).toISOString(),
          totalDurationSeconds: Math.floor(
            (workoutStore.sessionEndAt - workoutStore.sessionStartAt) / 1000,
          ),
          activeDurationSeconds: workoutStore.totalActiveSeconds,
          totalSetsCompleted: workoutStore.totalSetsCompleted,
        });
      } catch (error) {
        console.error("Failed to update workout history:", error);
      }
    }

    // Success haptic
    if (process.env.EXPO_OS === "ios") {
      void notificationAsync(NotificationFeedbackType.Success);
    }
  }, [
    workoutStore.comments,
    workoutStore.lastCompletedDate,
    workoutStore.streak,
    workoutStore.workoutHistoryId,
    workoutStore.sessionStartAt,
    workoutStore.sessionEndAt,
    workoutStore.totalActiveSeconds,
    workoutStore.totalSetsCompleted,
    settingsStore.restDaySettings,
    coldStreak.recordWorkout,
  ]);

  const restartSession = useCallback(async () => {
    workoutStore.resetWorkout();
    await clearTodayProgress();
  }, []);

  const stopSession = useCallback(() => {
    workoutStore.updateState({
      phase: "idle",
      currentSet: 0,
      activeSeconds: 0,
      restSecondsRemaining: 0,
      countdownRemaining: 0,
    });
  }, []);

  const incrementReps = useCallback(() => {
    workoutStore.incrementReps();
    void impactAsync(ImpactFeedbackStyle.Light);
  }, []);

  const decrementReps = useCallback(() => {
    if (workoutStore.currentReps > 0) {
      workoutStore.decrementReps();
      void impactAsync(ImpactFeedbackStyle.Light);
    }
  }, [workoutStore.currentReps]);

  return {
    // State
    state: workoutStore.state,
    currentExercise,
    currentExerciseIndex: workoutStore.state.currentExerciseIndex,
    exercises: CURRENT_EXERCISES,

    // Reps
    currentReps: workoutStore.currentReps,
    targetReps: workoutStore.targetReps,

    // Metrics
    totalActiveSeconds: workoutStore.totalActiveSeconds,
    totalSetsCompleted: workoutStore.totalSetsCompleted,
    sessionStartAt: workoutStore.sessionStartAt,
    sessionEndAt: workoutStore.sessionEndAt,

    // Comments
    comments: workoutStore.comments,
    setGlobalComment: workoutStore.setGlobalComment,
    setExerciseComment: workoutStore.setExerciseComment,

    // Streak
    streak: workoutStore.streak,
    lastCompletedDate: workoutStore.lastCompletedDate,
    resetStreak: workoutStore.resetStreak,

    // Loading
    progressLoaded: workoutStore.progressLoaded,
    streakLoaded: workoutStore.streakLoaded,

    // Derived
    isLastSet,
    isLastExercise,
    canCompleteSet,

    // Actions
    startSession,
    completeSet,
    skipRest: workoutStore.skipRest,
    pauseWorkout: workoutStore.pauseWorkout,
    resumeWorkout: workoutStore.resumeWorkout,
    restartSession,
    stopSession,
    incrementReps,
    decrementReps,
  };
}
