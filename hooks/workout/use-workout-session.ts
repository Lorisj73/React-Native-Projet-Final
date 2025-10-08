import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACTIVE_MIN_SECONDS_BEFORE_ACTION,
  EXERCISES,
  SessionState,
  WorkoutPhase,
  COUNTDOWN_SECONDS,
  STREAK_KEY,
  LAST_DONE_KEY,
} from "./types";
import {
  clearTodayProgress,
  loadDailyProgress,
  loadStreak,
  saveDailyProgress,
  updateStreakOnCompletion,
} from "./persistence";
import {
  ImpactFeedbackStyle,
  impactAsync,
  notificationAsync,
  NotificationFeedbackType,
} from "expo-haptics";
import { useAntiCheat } from "../sensors";
import { useRestDaySettings } from "../use-rest-day-settings";
import { useColdStreak } from "../use-cold-streak";
import { useExerciseCustomization } from "../use-exercise-customization";

/**
 * Main workout session hook.
 * Split version from original monolithic implementation.
 *
 * Responsibilities:
 * - Orchestrate workout state machine (idle -> active -> rest/longRest -> finished)
 * - Persist per-day exercise completion
 * - Handle streak tracking (Duolingo-style)
 * - Minimal, extensible, testable
 */
export function useWorkoutSession() {
  // Loading status flags
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [streakLoaded, setStreakLoaded] = useState(false);

  // Streak state
  const [streak, setStreak] = useState(0);
  const [lastCompletedDate, setLastCompletedDate] = useState<string | null>(
    null
  );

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

  const intervalRef = useRef<number | null>(null);

  // Anti-cheat system for motion and app state detection
  const antiCheat = useAntiCheat({
    enableMotionDetection: true,
    enableAppStateDetection: true,
    motionThreshold: 0.3,
    resetOnSessionStart: true,
  });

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
  const currentExerciseBase = EXERCISES[state.currentExerciseIndex];
  const currentExercise = exerciseCustomization.getEffectiveExercise(currentExerciseBase.name);
  const isLastSet = state.currentSet === currentExercise.sets;
  const isLastExercise =
    state.currentExerciseIndex === EXERCISES.length - 1;
  const canCompleteSet =
    state.phase === "active" &&
    (currentExercise.mode === "repetition"
      ? state.activeSeconds >= ACTIVE_MIN_SECONDS_BEFORE_ACTION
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

      if (indexes.length === EXERCISES.length) {
        // Entire workout already done today
        setState((prev) => ({
          ...prev,
          phase: "finished",
          completedExerciseIndexes: indexes,
          currentExerciseIndex: EXERCISES.length - 1,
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
  }, [lastCompletedDate, streak, restDaySettings.settings.restDay, restDaySettings.settings.isEnabled, coldStreak.recordWorkout]);

  /* -------------------- Actions -------------------- */

  const countdownAnchorRef = useRef<number | null>(null);
  const activeAnchorRef = useRef<number | null>(null);

  const startSession = useCallback(() => {
    countdownAnchorRef.current = Date.now();
    setState((prev) => ({
      ...prev,
      phase: "countdown",
      currentSet: 0,
      activeSeconds: 0,
      restSecondsRemaining: 0,
      countdownRemaining: COUNTDOWN_SECONDS,
    }));
    // Start anti-cheat monitoring when session starts
    void antiCheat.startMonitoring();
  }, [antiCheat]);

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
    // Stop anti-cheat monitoring when session stops
    antiCheat.stopMonitoring();
    // On ne touche pas au stockage: l'utilisateur pourra reprendre
  }, [antiCheat]);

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
    (finishedSetNumber: number) => {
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
          // Stop anti-cheat monitoring when workout is finished
          antiCheat.stopMonitoring();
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
      isLastExercise,
      markExerciseCompleted,
      finalizeDayIfNeeded,
      state.currentExerciseIndex,
    ]
  );

  const continueSet = useCallback(() => {
    if (!canCompleteSet || state.phase !== "active") return;
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Light);
    }
    transitionAfterSet(state.currentSet);
  }, [canCompleteSet, state.phase, state.currentSet, transitionAfterSet]);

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
      EXERCISES.map((ex, i) => {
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
    [state.completedExerciseIndexes, state.currentExerciseIndex, state.phase, exerciseCustomization]
  );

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
    completedExercisesCount: state.completedExerciseIndexes.length,
    totalExercises: EXERCISES.length,
    streak,
    countdownRemaining: state.countdownRemaining,
    // Anti-cheat detection
    isPhoneMoving: antiCheat.isPhoneMoving,
    cheatCount: antiCheat.cheatCount,
    cheatMessage: antiCheat.cheatMessage,
    isCurrentlyCheating: antiCheat.isCurrentlyCheating,
    antiCheatActive: antiCheat.isActive,
    delayActive: antiCheat.delayActive,
    // Cold streak system
    coldStreakPoints: coldStreak.points,
    coldStreakConsecutiveDays: coldStreak.consecutiveDays,
    coldStreakCanRestore: coldStreak.canRestoreStreak,
    coldStreakDaysUntilNext: coldStreak.daysUntilNextPoint,
    // Cheat popup
    showCheatPopup: antiCheat.showCheatPopup,
    pendingCheat: antiCheat.pendingCheat,
    // Actions
    startSession,
    continueSet,
    restartSession,
    stopSession,
    pauseWorkout,
    resumeWorkout,
    getCheatStats: antiCheat.getCheatStats,
    restoreStreak: coldStreak.useStreakRestore,
    handleCheatUseFreeze: antiCheat.handleUseFreeze,
    handleCheatResetStreak: antiCheat.handleResetStreak,
    closeCheatPopup: antiCheat.closeCheatPopup,
    resetStreak,
  };
}
