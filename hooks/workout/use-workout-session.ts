import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    impactAsync,
    ImpactFeedbackStyle,
    notificationAsync,
    NotificationFeedbackType,
} from "expo-haptics";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useColdStreak } from "../use-cold-streak";
import { useExerciseCustomization } from "../use-exercise-customization";
import { useRestDaySettings } from "../use-rest-day-settings";
import {
    clearTodayProgress,
    loadCommentsForDate,
    loadDailyProgress,
    loadStreak,
    saveCommentsForDate,
    saveDailyProgress,
    saveWorkoutHistory,
    saveWorkoutSet,
    updateStreakOnCompletion,
    updateWorkoutHistory,
} from "./persistence";
import {
    ACTIVE_MIN_SECONDS_BEFORE_ACTION,
    COUNTDOWN_SECONDS,
    EXERCISES,
    LAST_DONE_KEY,
    SessionState,
    STREAK_KEY,
    WorkoutComments,
    WorkoutPhase,
    type WorkoutExercise,
} from "./types";

export type SessionType = 'standard' | 'amrap' | 'hiit' | 'emom';

export interface UseWorkoutSessionOptions {
  exercises?: readonly WorkoutExercise[];
  sessionType?: SessionType;
  sessionId?: number;
}

/**
 * Main workout session hook.
 * Split version from original monolithic implementation.
 *
 * Responsibilities:
 * - Orchestrate workout state machine (idle -> active -> rest/longRest -> finished)
 * - Persist per-day exercise completion
 * - Handle streak tracking (Duolingo-style)
 * - Support different session types (standard, AMRAP, HIIT, EMOM)
 * - Minimal, extensible, testable
 */
export function useWorkoutSession(options: UseWorkoutSessionOptions = {}) {
  const {
    exercises: customExercises,
    sessionType = 'standard',
    sessionId = null,
  } = options;

  // Use custom exercises or fallback to default EXERCISES
  const CURRENT_EXERCISES = customExercises ?? EXERCISES;
  // Loading status flags
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [streakLoaded, setStreakLoaded] = useState(false);

  // Streak state
  const [streak, setStreak] = useState(0);
  const [lastCompletedDate, setLastCompletedDate] = useState<string | null>(
    null
  );

  // Comments
  const [comments, setComments] = useState<WorkoutComments>({
    globalComment: "",
    exerciseComments: {},
  });

  // Summary metrics
  const [totalActiveSeconds, setTotalActiveSeconds] = useState(0);
  const [totalSetsCompleted, setTotalSetsCompleted] = useState(0);
  const [sessionStartAt, setSessionStartAt] = useState<number | null>(null);
  const [sessionEndAt, setSessionEndAt] = useState<number | null>(null);
  const [workoutHistoryId, setWorkoutHistoryId] = useState<number | null>(null);

  // Core session runtime state
  const [state, setState] = useState<SessionState>({
    phase: "idle",
    currentSet: 0,
    activeSeconds: 0,
    restSecondsRemaining: 0,
    countdownRemaining: 0,
    currentExerciseIndex: 0,
    completedExerciseIndexes: [],
  });

  // Repetition counter for repetition mode exercises
  const [currentReps, setCurrentReps] = useState(0);
  const [targetReps, setTargetReps] = useState(0);

  const intervalRef = useRef<number | null>(null);

  // Rest day settings for streak calculation
  const restDaySettings = useRestDaySettings();

  // Cold streak system for streak restoration
  const coldStreak = useColdStreak();

  // Exercise customization for display names
  const exerciseCustomization = useExerciseCustomization();

  // Reset streak to 0
  const resetStreak = useCallback(async () => {
    setStreak(0);
    setLastCompletedDate(null);
    await coldStreak.resetConsecutiveDays();
    // Clear streak from storage
    try {
      await AsyncStorage.removeItem(STREAK_KEY);
      await AsyncStorage.removeItem(LAST_DONE_KEY);
    } catch {
      // Ignore errors
    }
  }, [coldStreak]);

  // Derived computed values using effective exercises (with customizations)
  const currentExerciseBase = CURRENT_EXERCISES[state.currentExerciseIndex];
  const currentExercise = exerciseCustomization.getEffectiveExercise(currentExerciseBase.name);
  const isLastSet = state.currentSet === currentExercise.sets;
  const isLastExercise =
    state.currentExerciseIndex === CURRENT_EXERCISES.length - 1;
  
  // For repetition mode: can complete only when target reps reached
  // For time mode: can complete when time elapsed
  const canCompleteSet =
    state.phase === "active" &&
    (currentExercise.mode === "repetition"
      ? currentReps >= targetReps
      : currentExercise.timePerSet
        ? state.activeSeconds >= currentExercise.timePerSet
        : state.activeSeconds >= ACTIVE_MIN_SECONDS_BEFORE_ACTION);

  /* -------------------- Loaders -------------------- */

  // Load daily progress
  useEffect(() => {
    let mounted = true;
    (async () => {
      const indexes = await loadDailyProgress();
      if (!mounted) return;

      if (indexes.length === CURRENT_EXERCISES.length) {
        // Entire workout already done today
        setState((prev) => ({
          ...prev,
          phase: "finished",
          completedExerciseIndexes: indexes,
          currentExerciseIndex: CURRENT_EXERCISES.length - 1,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          completedExerciseIndexes: indexes,
          currentExerciseIndex: indexes.length,
        }));
      }
      setProgressLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load comments for today
  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await loadCommentsForDate();
      if (!mounted) return;
      setComments(loaded);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load streak info
  useEffect(() => {
    let mounted = true;
    (async () => {
      const { streak: s, lastCompletedDate: last } = await loadStreak(
        restDaySettings.settings.restDay,
        restDaySettings.settings.isEnabled,
        coldStreak.useStreakRestore
      );
      if (!mounted) return;
      setStreak(s);
      setLastCompletedDate(last);
      setStreakLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, [restDaySettings.settings.restDay, restDaySettings.settings.isEnabled, coldStreak.useStreakRestore]);

  /* -------------------- Persistence Helpers -------------------- */

  const persistCompleted = useCallback(async (indexes: number[]) => {
    await saveDailyProgress(indexes);
  }, []);

  const finalizeDayIfNeeded = useCallback(async () => {
    const result = await updateStreakOnCompletion(
      lastCompletedDate,
      streak,
      restDaySettings.settings.restDay,
      restDaySettings.settings.isEnabled,
      async () => {
        await coldStreak.recordWorkout();
      }
    );
    setStreak(result.streak);
    setLastCompletedDate(result.lastCompletedDate);

    // Update workout history with final statistics
    if (workoutHistoryId !== null && sessionStartAt && sessionEndAt) {
      try {
        await updateWorkoutHistory(workoutHistoryId, {
          endTime: new Date(sessionEndAt).toISOString(),
          totalDurationSeconds: Math.floor((sessionEndAt - sessionStartAt) / 1000),
          activeDurationSeconds: totalActiveSeconds,
          totalSetsCompleted: totalSetsCompleted,
        });
      } catch (error) {
        console.error('Failed to update workout history:', error);
      }
    }
  }, [lastCompletedDate, streak, restDaySettings.settings.restDay, restDaySettings.settings.isEnabled, coldStreak.recordWorkout, sessionStartAt, sessionEndAt, totalActiveSeconds, totalSetsCompleted, workoutHistoryId]);

  /* -------------------- Actions -------------------- */

  const countdownAnchorRef = useRef<number | null>(null);
  const activeAnchorRef = useRef<number | null>(null);

  const startSession = useCallback(async () => {
    const startTime = Date.now();
    countdownAnchorRef.current = startTime;
    setSessionStartAt(startTime);
    setSessionEndAt(null);
    setTotalActiveSeconds(0);
    setTotalSetsCompleted(0);
    
    // Create workout history entry immediately at start
    try {
      const historyId = await saveWorkoutHistory({
        sessionId: sessionId,
        completedDate: new Date().toISOString().split('T')[0],
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(startTime).toISOString(), // Will be updated at end
        totalDurationSeconds: 0,
        activeDurationSeconds: 0,
        totalSetsCompleted: 0,
      });
      setWorkoutHistoryId(historyId);
    } catch (error) {
      console.error('Failed to create workout history:', error);
    }
    
    // Initialize reps counter
    setCurrentReps(0);
    const firstExercise = exerciseCustomization.getEffectiveExercise(CURRENT_EXERCISES[0].name);
    setTargetReps(firstExercise.repetitionsPerSet || 10); // Use exercise's repetitionsPerSet or default to 10
    setState((prev) => ({
      ...prev,
      phase: "countdown",
      currentSet: 0,
      activeSeconds: 0,
      restSecondsRemaining: 0,
      countdownRemaining: COUNTDOWN_SECONDS,
    }));
  }, [exerciseCustomization, CURRENT_EXERCISES, sessionId]);

  const restartSession = useCallback(() => {
    // Reset + clear stored progress (full restart)
    setState({
      phase: "idle",
      currentSet: 0,
      activeSeconds: 0,
      restSecondsRemaining: 0,
      countdownRemaining: 0,
      currentExerciseIndex: 0,
      completedExerciseIndexes: [],
    });
    void clearTodayProgress();
    setTotalActiveSeconds(0);
    setTotalSetsCompleted(0);
    setSessionStartAt(null);
    setSessionEndAt(null);
    setWorkoutHistoryId(null);
  }, []);

  const stopSession = useCallback(() => {
    // Stop sans perdre la progression déjà réalisée aujourd'hui
    setState((prev) => ({
      ...prev,
      phase: "idle",
      currentSet: 0,
      activeSeconds: 0,
      restSecondsRemaining: 0,
      countdownRemaining: 0,
    }));
    // On ne touche pas au stockage: l'utilisateur pourra reprendre
    setTotalActiveSeconds(0);
    setTotalSetsCompleted(0);
    setSessionStartAt(null);
    setSessionEndAt(null);
  }, []);

  // Skip current rest/long rest and continue immediately
  const skipRest = useCallback(() => {
    setState((prev) => {
      if (prev.phase === "rest") {
        activeAnchorRef.current = Date.now();
        // Reset reps counter for new set
        setCurrentReps(0);
        const nextExercise = exerciseCustomization.getEffectiveExercise(CURRENT_EXERCISES[prev.currentExerciseIndex].name);
        setTargetReps(nextExercise.repetitionsPerSet || 10); // Use exercise's repetitionsPerSet
        return {
          ...prev,
          phase: "active",
          currentSet: prev.currentSet + 1,
          activeSeconds: 0,
          restSecondsRemaining: 0,
        };
      }

      if (prev.phase === "longRest") {
        activeAnchorRef.current = Date.now();
        // Reset reps counter for new exercise
        setCurrentReps(0);
        const nextExercise = exerciseCustomization.getEffectiveExercise(CURRENT_EXERCISES[prev.currentExerciseIndex + 1].name);
        setTargetReps(nextExercise.repetitionsPerSet || 10); // Use exercise's repetitionsPerSet
        return {
          ...prev,
          phase: "active",
          currentExerciseIndex: prev.currentExerciseIndex + 1,
          currentSet: 1,
          activeSeconds: 0,
          restSecondsRemaining: 0,
        };
      }

      return prev;
    });
  }, [exerciseCustomization, CURRENT_EXERCISES]);

  const markExerciseCompleted = useCallback(
    async (exerciseIndex: number) => {
      setState((prev) => {
        if (prev.completedExerciseIndexes.includes(exerciseIndex)) return prev;
        const nextCompleted = [...prev.completedExerciseIndexes, exerciseIndex];
        void persistCompleted(nextCompleted);
        return { ...prev, completedExerciseIndexes: nextCompleted };
      });
    },
    [persistCompleted]
  );

  const transitionAfterSet = useCallback(
    async (finishedSetNumber: number) => {
      setTotalSetsCompleted((prev) => prev + 1);
      
      // Save the completed set to database if we have a workoutHistoryId
      if (workoutHistoryId !== null) {
        try {
          await saveWorkoutSet({
            workoutHistoryId,
            exerciseId: currentExercise.id,
            setNumber: finishedSetNumber,
            durationSeconds: currentExercise.mode === 'time' ? state.activeSeconds : undefined,
            reps: currentExercise.mode === 'repetition' ? currentReps : undefined,
            completedAt: new Date().toISOString(),
          });
        } catch (error) {
          console.error('Failed to save workout set:', error);
        }
      }
      
      const lastSetNow = finishedSetNumber === currentExercise.sets;
      if (lastSetNow) {
        void markExerciseCompleted(state.currentExerciseIndex);
        if (isLastExercise) {
          if (process.env.EXPO_OS === "ios") {
            void notificationAsync(NotificationFeedbackType.Success);
          }
          setState((prev) => ({
            ...prev,
            phase: "finished",
            restSecondsRemaining: 0,
            activeSeconds: 0,
          }));
          setSessionEndAt(Date.now());
          void finalizeDayIfNeeded();
        } else {
          if (process.env.EXPO_OS === "ios") {
            void impactAsync(ImpactFeedbackStyle.Medium);
          }
          // Exercise transition rest
          setState((prev) => ({
            ...prev,
            phase: "longRest",
            restSecondsRemaining: currentExercise.longRestSeconds,
            activeSeconds: 0,
          }));
        }
      } else {
        if (process.env.EXPO_OS === "ios") {
          void impactAsync(ImpactFeedbackStyle.Light);
        }
        // Set rest
        setState((prev) => ({
          ...prev,
          phase: "rest",
          restSecondsRemaining: currentExercise.standardRestSeconds,
          activeSeconds: 0,
        }));
      }
    },
    [
      currentExercise.longRestSeconds,
      currentExercise.standardRestSeconds,
      currentExercise.sets,
      currentExercise.id,
      currentExercise.mode,
      isLastExercise,
      markExerciseCompleted,
      finalizeDayIfNeeded,
      state.currentExerciseIndex,
      state.activeSeconds,
      workoutHistoryId,
      currentReps,
    ]
  );

  const continueSet = useCallback(() => {
    if (!canCompleteSet || state.phase !== "active") return;
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Light);
    }
    transitionAfterSet(state.currentSet);
  }, [canCompleteSet, state.phase, state.currentSet, transitionAfterSet]);

  // Increment repetitions counter (for repetition mode)
  const incrementReps = useCallback(() => {
    if (state.phase !== "active" || currentExercise.mode !== "repetition") return;
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Light);
    }
    setCurrentReps(prev => prev + 1);
  }, [state.phase, currentExercise.mode]);

  /* -------------------- Timer Side Effects -------------------- */

  const clearTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Auto-complete time-based exercises
  useEffect(() => {
    if (state.phase === "active" &&
        currentExercise.mode === "time" &&
        currentExercise.timePerSet &&
        state.activeSeconds >= currentExercise.timePerSet) {

      if (process.env.EXPO_OS === "ios") {
        void impactAsync(ImpactFeedbackStyle.Medium);
      }

      // Auto-trigger set completion
      setTimeout(() => {
        transitionAfterSet(state.currentSet);
      }, 100);
    }
  }, [state.phase, state.activeSeconds, state.currentSet, currentExercise.mode, currentExercise.timePerSet, transitionAfterSet]);

  // Update targetReps when currentExercise changes (including when settings are updated)
  useEffect(() => {
    if (currentExercise.mode === 'repetition') {
      setTargetReps(currentExercise.repetitionsPerSet || 10);
    }
  }, [currentExercise.mode, currentExercise.repetitionsPerSet]);

  useEffect(() => {
    clearTimer();
    // Don't run timers if paused
    if (state.phase === "paused") {
      return clearTimer;
    }
    if (state.phase === "countdown") {
      // Interval haute fréquence (100ms) avec calcul temps réel
      if (!countdownAnchorRef.current) {
        countdownAnchorRef.current = Date.now();
      }
      intervalRef.current = setInterval(() => {
        setState((prev) => {
          // Don't update if paused
          if (prev.phase === "paused") {
            return prev;
          }
          if (prev.phase !== "countdown") return prev;
          const anchor = countdownAnchorRef.current ?? Date.now();
          const elapsedMs = Date.now() - anchor;
          const remaining = Math.ceil(COUNTDOWN_SECONDS - elapsedMs / 1000);

          // Haptics:
          // - Light sur chaque seconde (3->2, 2->1) sauf la toute première (quand prev.countdownRemaining === COUNTDOWN_SECONDS)
          // - Medium juste avant le passage en active
          if (process.env.EXPO_OS === "ios") {
            if (remaining <= 0) {
              void impactAsync(ImpactFeedbackStyle.Medium);
            } else if (
              remaining !== prev.countdownRemaining &&
              remaining < COUNTDOWN_SECONDS
            ) {
              void impactAsync(ImpactFeedbackStyle.Light);
            }
          }

          if (remaining <= 0) {
            activeAnchorRef.current = Date.now();
            return {
              ...prev,
              phase: "active",
              currentSet: 1,
              activeSeconds: 0,
              countdownRemaining: 0,
            };
          }
          if (remaining !== prev.countdownRemaining) {
            return { ...prev, countdownRemaining: remaining };
          }
          return prev;
        });
      }, 100) as unknown as number;
    } else if (state.phase === "active") {
      if (!activeAnchorRef.current) {
        activeAnchorRef.current = Date.now();
      }
      intervalRef.current = setInterval(() => {
        setState((prev) => {
          // Don't update if paused
          if (prev.phase === "paused") return prev;
          if (prev.phase !== "active") return prev;
          const anchor = activeAnchorRef.current ?? Date.now();
          const elapsedMs = Date.now() - anchor;
          const elapsedSeconds = Math.floor(elapsedMs / 1000);

          if (elapsedSeconds !== prev.activeSeconds) {
            const delta = Math.max(0, elapsedSeconds - prev.activeSeconds);
            if (delta > 0) {
              setTotalActiveSeconds((t) => t + delta);
            }
            return { ...prev, activeSeconds: elapsedSeconds };
          }
          return prev;
        });
      }, 250) as unknown as number;
    } else if (state.phase === "rest" || state.phase === "longRest") {
      // Reset anchor so a new active phase restarts timing precisely
      activeAnchorRef.current = null;
      intervalRef.current = setInterval(() => {
        setState((prev) => {
          // Don't update if paused
          if (prev.phase === "paused") {
            return prev;
          }
          const next = prev.restSecondsRemaining - 1;
          if (next <= 0) {
            if (prev.phase === "rest") {
              if (process.env.EXPO_OS === "ios") {
                void impactAsync(ImpactFeedbackStyle.Light);
              }
              return {
                ...prev,
                phase: "active",
                currentSet: prev.currentSet + 1,
                activeSeconds: 0,
                restSecondsRemaining: 0,
              };
            }
            if (prev.phase === "longRest") {
              if (isLastExercise) {
                if (process.env.EXPO_OS === "ios") {
                  void notificationAsync(NotificationFeedbackType.Success);
                }
                setSessionEndAt(Date.now());
                return {
                  ...prev,
                  phase: "finished",
                  restSecondsRemaining: 0,
                };
              }
              if (process.env.EXPO_OS === "ios") {
                void impactAsync(ImpactFeedbackStyle.Medium);
              }
              return {
                ...prev,
                phase: "active",
                currentExerciseIndex: prev.currentExerciseIndex + 1,
                currentSet: 1,
                activeSeconds: 0,
                restSecondsRemaining: 0,
              };
            }
          }
          return { ...prev, restSecondsRemaining: next };
        });
      }, 1000) as unknown as number;
    }
    return clearTimer;
  }, [state.phase, clearTimer, isLastExercise]);

  // Pause and resume functionality
  const pauseWorkout = useCallback(() => {
    clearTimer();
    setState(prev => ({
      ...prev,
      pausedPhase: prev.phase,
      pausedTime: prev.phase === "rest" || prev.phase === "longRest"
        ? prev.restSecondsRemaining
        : prev.phase === "countdown"
          ? prev.countdownRemaining
          : prev.activeSeconds,
      phase: "paused",
    }));
  }, [clearTimer]);

  const resumeWorkout = useCallback(() => {
    setState(prev => {
      if (prev.pausedPhase) {
        const resumeState = { ...prev, phase: prev.pausedPhase };

        if (prev.pausedPhase === "rest" || prev.pausedPhase === "longRest") {
          resumeState.restSecondsRemaining = prev.pausedTime || 0;
        } else if (prev.pausedPhase === "countdown") {
          resumeState.countdownRemaining = prev.pausedTime || 0;
          // Adjust countdown anchor to account for paused time
          const remainingSeconds = prev.pausedTime || 0;
          countdownAnchorRef.current = Date.now() - (COUNTDOWN_SECONDS - remainingSeconds) * 1000;
        } else if (prev.pausedPhase === "active") {
          resumeState.activeSeconds = prev.pausedTime || 0;
          // Adjust active anchor to account for paused time
          const elapsedSeconds = prev.pausedTime || 0;
          activeAnchorRef.current = Date.now() - elapsedSeconds * 1000;
        }

        return resumeState;
      }
      return prev;
    });
  }, []);

  // Cleanup on unmount
  useEffect(
    () => () => {
      clearTimer();
      if (state.phase !== "countdown") {
        countdownAnchorRef.current = null;
      }
    },
    [clearTimer, state.phase]
  );

  /* -------------------- Derived Presentation Data -------------------- */

  const displayTitle = useMemo(() => {
    if (!progressLoaded || !streakLoaded) return "Loading...";
    switch (state.phase) {
      case "idle":
        return "Session ready";
      case "countdown":
        return `Starting in ${state.countdownRemaining}s`;
      case "active":
        const displayName = exerciseCustomization.getDisplayName(currentExercise.name);
        const modeInfo = currentExercise.mode === "time" && currentExercise.timePerSet
          ? ` (${currentExercise.timePerSet}s)`
          : "";
        return `${displayName}${modeInfo} - Set ${state.currentSet}/${currentExercise.sets}`;
      case "rest":
        return "Set rest";
      case "longRest":
        return "Exercise rest";
      case "finished":
        return "Completed";
      case "paused":
        return "Paused";
      default:
        return "Rest";
    }
  }, [
    state.phase,
    state.currentSet,
    currentExercise.name,
    currentExercise.sets,
    progressLoaded,
    streakLoaded,
  ]);

  const exercisesProgress = useMemo(
    () =>
      CURRENT_EXERCISES.map((ex, i) => {
        const effectiveExercise = exerciseCustomization.getEffectiveExercise(ex.name);
        return {
          name: exerciseCustomization.getDisplayName(ex.name),
          mode: effectiveExercise.mode,
          sets: effectiveExercise.sets,
          timePerSet: effectiveExercise.timePerSet,
          index: i,
          done: state.completedExerciseIndexes.includes(i),
          current: i === state.currentExerciseIndex && state.phase !== "finished",
        };
      }),
    [state.completedExerciseIndexes, state.currentExerciseIndex, state.phase, exerciseCustomization, CURRENT_EXERCISES]
  );

  const totalSetsPlanned = useMemo(
    () =>
      CURRENT_EXERCISES.reduce((acc, ex) => {
        const effective = exerciseCustomization.getEffectiveExercise(ex.name);
        return acc + (effective.sets ?? ex.sets);
      }, 0),
    [exerciseCustomization, CURRENT_EXERCISES]
  );

  const completedExercisesCount = state.completedExerciseIndexes.length;

  const sessionDurationSeconds = useMemo(() => {
    if (!sessionStartAt) return 0;
    const end = sessionEndAt ?? Date.now();
    return Math.max(0, Math.floor((end - sessionStartAt) / 1000));
  }, [sessionStartAt, sessionEndAt]);

  const summary = useMemo(
    () => ({
      totalExercises: CURRENT_EXERCISES.length,
      completedExercises: completedExercisesCount,
      totalSets: totalSetsPlanned,
      completedSets: totalSetsCompleted,
      activeSecondsTotal: totalActiveSeconds,
      sessionDurationSeconds,
    }),
    [completedExercisesCount, totalSetsPlanned, totalSetsCompleted, totalActiveSeconds, sessionDurationSeconds, CURRENT_EXERCISES]
  );

  const setGlobalComment = useCallback((text: string) => {
    setComments((prev) => {
      const next = { ...prev, globalComment: text };
      if (workoutHistoryId) {
        void saveCommentsForDate(workoutHistoryId, next);
      }
      return next;
    });
  }, [workoutHistoryId]);

  const setExerciseComment = useCallback((exerciseIndex: number, text: string) => {
    setComments((prev) => {
      const next = {
        ...prev,
        exerciseComments: {
          ...prev.exerciseComments,
          [exerciseIndex]: text,
        },
      };
      if (workoutHistoryId) {
        void saveCommentsForDate(workoutHistoryId, next);
      }
      return next;
    });
  }, [workoutHistoryId]);

  /* -------------------- Public API -------------------- */

  return {
    phase: state.phase as WorkoutPhase,
    currentSet: state.currentSet,
    totalSets: currentExercise.sets,
    activeSeconds: state.activeSeconds,
    restSecondsRemaining: state.restSecondsRemaining,
    exerciseName: exerciseCustomization.getDisplayName(currentExercise.name),
    currentExercise,
    isLastSet,
    canCompleteSet,
    displayTitle,
    isLastExercise,
    exercises: exercisesProgress,
    completedExercisesCount,
    totalExercises: CURRENT_EXERCISES.length,
    sessionType,
    streak,
    countdownRemaining: state.countdownRemaining,
    // Repetition mode
    currentReps,
    targetReps,
    // Cold streak system
    coldStreakPoints: coldStreak.points,
    coldStreakConsecutiveDays: coldStreak.consecutiveDays,
    coldStreakCanRestore: coldStreak.canRestoreStreak,
    coldStreakDaysUntilNext: coldStreak.daysUntilNextPoint,
    // Actions
    startSession,
    continueSet,
    incrementReps,
    restartSession,
    stopSession,
    skipRest,
    pauseWorkout,
    resumeWorkout,
    restoreStreak: coldStreak.useStreakRestore,
    resetStreak,
    comments,
    setGlobalComment,
    setExerciseComment,
    summary,
  };
}
