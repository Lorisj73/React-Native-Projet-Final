/**
 * Tests for Workout Store
 */

import { useWorkoutStore } from '../workout-store';
import { COUNTDOWN_SECONDS, type WorkoutExercise } from '@/hooks/workout/types';

describe('Workout Store', () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    const { resetWorkout } = useWorkoutStore.getState();
    resetWorkout();
  });

  describe('Session Management', () => {
    it('should initialize with idle state', () => {
      const { state } = useWorkoutStore.getState();
      expect(state.phase).toBe('idle');
      expect(state.currentSet).toBe(0);
      expect(state.currentExerciseIndex).toBe(0);
    });

    it('should set session type', () => {
      const { setSessionType, sessionType } = useWorkoutStore.getState();
      setSessionType('amrap');
      expect(useWorkoutStore.getState().sessionType).toBe('amrap');
    });

    it('should set session ID', () => {
      const { setSessionId } = useWorkoutStore.getState();
      setSessionId(123);
      expect(useWorkoutStore.getState().sessionId).toBe(123);
    });

    it('should set exercises', () => {
      const { setExercises } = useWorkoutStore.getState();
      const exercises: WorkoutExercise[] = [
        {
          name: 'Push-ups',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      expect(useWorkoutStore.getState().exercises).toEqual(exercises);
    });
  });

  describe('Phase Transitions', () => {
    it('should start workout with countdown phase', () => {
      const { startWorkout, state } = useWorkoutStore.getState();
      startWorkout();
      const newState = useWorkoutStore.getState();
      expect(newState.state.phase).toBe('countdown');
      expect(newState.state.countdownRemaining).toBe(COUNTDOWN_SECONDS);
      expect(newState.sessionStartAt).toBeTruthy();
    });

    it('should start countdown', () => {
      const { startCountdown } = useWorkoutStore.getState();
      startCountdown();
      const { state } = useWorkoutStore.getState();
      expect(state.phase).toBe('countdown');
      expect(state.countdownRemaining).toBe(COUNTDOWN_SECONDS);
    });

    it('should start a set', () => {
      const { startSet, state } = useWorkoutStore.getState();
      startSet();
      const newState = useWorkoutStore.getState();
      expect(newState.state.phase).toBe('active');
      expect(newState.state.currentSet).toBe(1);
      expect(newState.state.activeSeconds).toBe(0);
      expect(newState.currentReps).toBe(0);
    });

    it('should pause and resume workout', () => {
      const { startSet, pauseWorkout, resumeWorkout } = useWorkoutStore.getState();
      
      // Start a set
      startSet();
      let state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('active');
      
      // Pause
      pauseWorkout();
      state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('paused');
      expect(state.pausedPhase).toBe('active');
      
      // Resume
      resumeWorkout();
      state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('active');
      expect(state.pausedPhase).toBeUndefined();
    });

    it('should complete a set and move to rest', () => {
      const { setExercises, startSet, completeSet } = useWorkoutStore.getState();
      
      // Setup exercise
      const exercises: WorkoutExercise[] = [
        {
          name: 'Test',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      
      // Start first set
      startSet();
      
      // Complete first set (not last)
      completeSet();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('rest');
      expect(state.restSecondsRemaining).toBe(60);
    });

    it('should complete last set and move to long rest', () => {
      const { setExercises, updateState, completeSet } = useWorkoutStore.getState();
      
      // Setup exercises
      const exercises: WorkoutExercise[] = [
        {
          name: 'Exercise 1',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
        {
          name: 'Exercise 2',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      
      // Simulate being on last set of first exercise
      updateState({
        phase: 'active',
        currentSet: 3,
        currentExerciseIndex: 0,
      });
      
      // Complete last set
      completeSet();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('longRest');
      expect(state.restSecondsRemaining).toBe(120);
    });

    it('should finish workout when completing last set of last exercise', () => {
      const { setExercises, updateState, completeSet } = useWorkoutStore.getState();
      
      // Setup exercise
      const exercises: WorkoutExercise[] = [
        {
          name: 'Test',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      
      // Simulate being on last set of last exercise
      updateState({
        phase: 'active',
        currentSet: 3,
        currentExerciseIndex: 0,
      });
      
      // Complete last set
      completeSet();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('finished');
      expect(useWorkoutStore.getState().sessionEndAt).toBeTruthy();
    });

    it('should skip rest and move to next set', () => {
      const { setExercises, updateState, skipRest } = useWorkoutStore.getState();
      
      const exercises: WorkoutExercise[] = [
        {
          name: 'Test',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      
      // Set to rest phase
      updateState({
        phase: 'rest',
        currentSet: 1,
        restSecondsRemaining: 60,
      });
      
      skipRest();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('countdown');
      expect(state.countdownRemaining).toBe(COUNTDOWN_SECONDS);
    });

    it('should skip long rest and move to next exercise', () => {
      const { setExercises, updateState, skipRest } = useWorkoutStore.getState();
      
      const exercises: WorkoutExercise[] = [
        {
          name: 'Exercise 1',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
        {
          name: 'Exercise 2',
          mode: 'repetition',
          sets: 3,
          repetitionsPerSet: 10,
          standardRestSeconds: 60,
          longRestSeconds: 120,
        },
      ];
      setExercises(exercises);
      
      // Set to long rest after first exercise
      updateState({
        phase: 'longRest',
        currentExerciseIndex: 0,
        currentSet: 3,
        restSecondsRemaining: 120,
      });
      
      skipRest();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('countdown');
      expect(state.currentExerciseIndex).toBe(1);
      expect(state.currentSet).toBe(0);
    });
  });

  describe('Timer Management', () => {
    it('should tick countdown', () => {
      const { startCountdown, tick } = useWorkoutStore.getState();
      startCountdown();
      
      tick();
      expect(useWorkoutStore.getState().state.countdownRemaining).toBe(COUNTDOWN_SECONDS - 1);
      
      tick();
      expect(useWorkoutStore.getState().state.countdownRemaining).toBe(COUNTDOWN_SECONDS - 2);
    });

    it('should transition from countdown to active when countdown reaches 0', () => {
      const { updateState, tick } = useWorkoutStore.getState();
      
      updateState({
        phase: 'countdown',
        countdownRemaining: 1,
      });
      
      tick();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('active');
      expect(state.currentSet).toBe(1);
      expect(state.activeSeconds).toBe(0);
    });

    it('should tick active seconds', () => {
      const { startSet, tick } = useWorkoutStore.getState();
      startSet();
      
      tick();
      expect(useWorkoutStore.getState().state.activeSeconds).toBe(1);
      expect(useWorkoutStore.getState().totalActiveSeconds).toBe(1);
      
      tick();
      expect(useWorkoutStore.getState().state.activeSeconds).toBe(2);
      expect(useWorkoutStore.getState().totalActiveSeconds).toBe(2);
    });

    it('should tick rest seconds', () => {
      const { updateState, tick } = useWorkoutStore.getState();
      
      updateState({
        phase: 'rest',
        restSecondsRemaining: 60,
      });
      
      tick();
      expect(useWorkoutStore.getState().state.restSecondsRemaining).toBe(59);
    });

    it('should transition from rest to countdown when rest reaches 0', () => {
      const { updateState, tick } = useWorkoutStore.getState();
      
      updateState({
        phase: 'rest',
        restSecondsRemaining: 1,
        currentSet: 1,
      });
      
      tick();
      const state = useWorkoutStore.getState().state;
      expect(state.phase).toBe('countdown');
      expect(state.countdownRemaining).toBe(COUNTDOWN_SECONDS);
    });
  });

  describe('Reps Management', () => {
    it('should increment reps', () => {
      const { incrementReps } = useWorkoutStore.getState();
      
      incrementReps();
      expect(useWorkoutStore.getState().currentReps).toBe(1);
      
      incrementReps();
      expect(useWorkoutStore.getState().currentReps).toBe(2);
    });

    it('should decrement reps', () => {
      const { setTargetReps, incrementReps, decrementReps } = useWorkoutStore.getState();
      
      setTargetReps(10);
      incrementReps();
      incrementReps();
      incrementReps();
      
      expect(useWorkoutStore.getState().currentReps).toBe(3);
      
      decrementReps();
      expect(useWorkoutStore.getState().currentReps).toBe(2);
    });

    it('should not decrement below 0', () => {
      const { decrementReps } = useWorkoutStore.getState();
      
      decrementReps();
      expect(useWorkoutStore.getState().currentReps).toBe(0);
    });

    it('should set target reps', () => {
      const { setTargetReps } = useWorkoutStore.getState();
      
      setTargetReps(15);
      expect(useWorkoutStore.getState().targetReps).toBe(15);
    });

    it('should reset reps', () => {
      const { setTargetReps, incrementReps, resetReps } = useWorkoutStore.getState();
      
      setTargetReps(10);
      incrementReps();
      incrementReps();
      
      resetReps();
      expect(useWorkoutStore.getState().currentReps).toBe(0);
      expect(useWorkoutStore.getState().targetReps).toBe(0);
    });
  });

  describe('Comments Management', () => {
    it('should set global comment', () => {
      const { setGlobalComment } = useWorkoutStore.getState();
      
      setGlobalComment('Great workout!');
      expect(useWorkoutStore.getState().comments.globalComment).toBe('Great workout!');
    });

    it('should set exercise comment', () => {
      const { setExerciseComment } = useWorkoutStore.getState();
      
      setExerciseComment('Push-ups', 'Felt strong today');
      expect(useWorkoutStore.getState().comments.exerciseComments['Push-ups']).toBe('Felt strong today');
    });

    it('should handle multiple exercise comments', () => {
      const { setExerciseComment } = useWorkoutStore.getState();
      
      setExerciseComment('Push-ups', 'Good form');
      setExerciseComment('Pull-ups', 'Struggled a bit');
      
      const comments = useWorkoutStore.getState().comments;
      expect(comments.exerciseComments['Push-ups']).toBe('Good form');
      expect(comments.exerciseComments['Pull-ups']).toBe('Struggled a bit');
    });
  });

  describe('Streak Management', () => {
    it('should set streak', () => {
      const { setStreak } = useWorkoutStore.getState();
      
      setStreak(5);
      expect(useWorkoutStore.getState().streak).toBe(5);
    });

    it('should set last completed date', () => {
      const { setLastCompletedDate } = useWorkoutStore.getState();
      
      setLastCompletedDate('2026-01-27');
      expect(useWorkoutStore.getState().lastCompletedDate).toBe('2026-01-27');
    });

    it('should reset streak', () => {
      const { setStreak, setLastCompletedDate, resetStreak } = useWorkoutStore.getState();
      
      setStreak(10);
      setLastCompletedDate('2026-01-27');
      
      resetStreak();
      expect(useWorkoutStore.getState().streak).toBe(0);
      expect(useWorkoutStore.getState().lastCompletedDate).toBeNull();
    });
  });

  describe('Metrics Tracking', () => {
    it('should increment total sets completed', () => {
      const { incrementTotalSetsCompleted } = useWorkoutStore.getState();
      
      incrementTotalSetsCompleted();
      expect(useWorkoutStore.getState().totalSetsCompleted).toBe(1);
      
      incrementTotalSetsCompleted();
      expect(useWorkoutStore.getState().totalSetsCompleted).toBe(2);
    });

    it('should set session timestamps', () => {
      const { setSessionStartAt, setSessionEndAt } = useWorkoutStore.getState();
      
      const startTime = Date.now();
      setSessionStartAt(startTime);
      expect(useWorkoutStore.getState().sessionStartAt).toBe(startTime);
      
      const endTime = Date.now() + 1000;
      setSessionEndAt(endTime);
      expect(useWorkoutStore.getState().sessionEndAt).toBe(endTime);
    });

    it('should set workout history ID', () => {
      const { setWorkoutHistoryId } = useWorkoutStore.getState();
      
      setWorkoutHistoryId(42);
      expect(useWorkoutStore.getState().workoutHistoryId).toBe(42);
    });
  });

  describe('Reset', () => {
    it('should reset workout to initial state', () => {
      const {
        startWorkout,
        setStreak,
        setGlobalComment,
        incrementReps,
        resetWorkout,
      } = useWorkoutStore.getState();
      
      // Make some changes
      startWorkout();
      setStreak(5);
      setGlobalComment('Test');
      incrementReps();
      
      // Reset
      resetWorkout();
      
      // Check everything is back to initial
      const state = useWorkoutStore.getState();
      expect(state.state.phase).toBe('idle');
      expect(state.streak).toBe(0);
      expect(state.comments.globalComment).toBe('');
      expect(state.currentReps).toBe(0);
      expect(state.sessionStartAt).toBeNull();
    });
  });
});
