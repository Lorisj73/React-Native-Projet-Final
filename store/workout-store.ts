/**
 * Zustand store for workout session management
 * Centralizes all workout-related state and actions
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  SessionState,
  WorkoutPhase,
  WorkoutExercise,
  WorkoutComments,
} from '@/hooks/workout/types';
import {
  COUNTDOWN_SECONDS,
  ACTIVE_MIN_SECONDS_BEFORE_ACTION,
} from '@/hooks/workout/types';

export type SessionType = 'standard' | 'amrap' | 'hiit' | 'emom';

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
}

interface WorkoutActions {
  // Session management
  setSessionType: (type: SessionType) => void;
  setSessionId: (id: number | null) => void;
  setExercises: (exercises: WorkoutExercise[]) => void;
  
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
  sessionType: 'standard',
  sessionId: null,
  exercises: [],
  
  state: {
    phase: 'idle',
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
    globalComment: '',
    exerciseComments: {},
  },
  
  streak: 0,
  lastCompletedDate: null,
  
  progressLoaded: false,
  streakLoaded: false,
  isTimerRunning: false,
};

export const useWorkoutStore = create<WorkoutStore>()(
  immer((set) => ({
    ...initialState,
    
    // Session management
    setSessionType: (type) => set((state) => { state.sessionType = type; }),
    setSessionId: (id) => set((state) => { state.sessionId = id; }),
    setExercises: (exercises) => set((state) => { state.exercises = exercises; }),
    
    // Phase transitions
    startWorkout: () => set((state) => {
      state.state.phase = 'countdown';
      state.state.countdownRemaining = COUNTDOWN_SECONDS;
      state.sessionStartAt = Date.now();
    }),
    
    startCountdown: () => set((state) => {
      state.state.phase = 'countdown';
      state.state.countdownRemaining = COUNTDOWN_SECONDS;
    }),
    
    startSet: () => set((state) => {
      state.state.phase = 'active';
      state.state.currentSet += 1;
      state.state.activeSeconds = 0;
      state.currentReps = 0;
    }),
    
    completeSet: () => set((state) => {
      const currentExercise = state.exercises[state.state.currentExerciseIndex];
      if (!currentExercise) return;
      
      const isLastSet = state.state.currentSet === currentExercise.sets;
      const isLastExercise = state.state.currentExerciseIndex === state.exercises.length - 1;
      
      state.totalSetsCompleted += 1;
      
      if (isLastSet) {
        // Finished all sets for this exercise
        if (!state.state.completedExerciseIndexes.includes(state.state.currentExerciseIndex)) {
          state.state.completedExerciseIndexes.push(state.state.currentExerciseIndex);
        }
        
        if (isLastExercise) {
          // Finished entire workout
          state.state.phase = 'finished';
          state.sessionEndAt = Date.now();
        } else {
          // Move to long rest before next exercise
          state.state.phase = 'longRest';
          state.state.restSecondsRemaining = currentExercise.longRestSeconds;
        }
      } else {
        // More sets remaining for this exercise
        state.state.phase = 'rest';
        state.state.restSecondsRemaining = currentExercise.standardRestSeconds;
      }
    }),
    
    skipRest: () => set((state) => {
      if (state.state.phase === 'rest') {
        // Start next set of same exercise
        state.state.phase = 'countdown';
        state.state.countdownRemaining = COUNTDOWN_SECONDS;
      } else if (state.state.phase === 'longRest') {
        // Move to next exercise
        state.state.currentExerciseIndex += 1;
        state.state.currentSet = 0;
        state.state.phase = 'countdown';
        state.state.countdownRemaining = COUNTDOWN_SECONDS;
      }
    }),
    
    pauseWorkout: () => set((state) => {
      if (state.state.phase !== 'idle' && state.state.phase !== 'finished') {
        state.state.pausedPhase = state.state.phase;
        state.state.pausedTime = state.state.phase === 'active' 
          ? state.state.activeSeconds 
          : state.state.restSecondsRemaining;
        state.state.phase = 'paused';
      }
    }),
    
    resumeWorkout: () => set((state) => {
      if (state.state.phase === 'paused' && state.state.pausedPhase) {
        state.state.phase = state.state.pausedPhase;
        if (state.state.pausedTime !== undefined) {
          if (state.state.phase === 'active') {
            state.state.activeSeconds = state.state.pausedTime;
          } else if (state.state.phase === 'rest' || state.state.phase === 'longRest') {
            state.state.restSecondsRemaining = state.state.pausedTime;
          }
        }
        state.state.pausedPhase = undefined;
        state.state.pausedTime = undefined;
      }
    }),
    
    finishWorkout: () => set((state) => {
      state.state.phase = 'finished';
      state.sessionEndAt = Date.now();
    }),
    
    resetWorkout: () => set((state) => {
      Object.assign(state, initialState);
    }),
    
    // Timer updates
    tick: () => set((state) => {
      if (state.state.phase === 'countdown') {
        state.state.countdownRemaining -= 1;
        if (state.state.countdownRemaining <= 0) {
          state.state.phase = 'active';
          state.state.currentSet += 1;
          state.state.activeSeconds = 0;
          state.currentReps = 0;
        }
      } else if (state.state.phase === 'active') {
        state.state.activeSeconds += 1;
        state.totalActiveSeconds += 1;
      } else if (state.state.phase === 'rest' || state.state.phase === 'longRest') {
        state.state.restSecondsRemaining -= 1;
        if (state.state.restSecondsRemaining <= 0) {
          if (state.state.phase === 'rest') {
            // Start next set
            state.state.phase = 'countdown';
            state.state.countdownRemaining = COUNTDOWN_SECONDS;
          } else {
            // Move to next exercise
            state.state.currentExerciseIndex += 1;
            state.state.currentSet = 0;
            state.state.phase = 'countdown';
            state.state.countdownRemaining = COUNTDOWN_SECONDS;
          }
        }
      }
    }),
    
    setTimerRunning: (running) => set((state) => { state.isTimerRunning = running; }),
    
    // Reps management
    incrementReps: () => set((state) => { state.currentReps += 1; }),
    decrementReps: () => set((state) => { 
      if (state.currentReps > 0) state.currentReps -= 1; 
    }),
    setTargetReps: (reps) => set((state) => { state.targetReps = reps; }),
    resetReps: () => set((state) => { 
      state.currentReps = 0; 
      state.targetReps = 0;
    }),
    
    // Comments
    setGlobalComment: (comment) => set((state) => { 
      state.comments.globalComment = comment; 
    }),
    setExerciseComment: (exerciseName, comment) => set((state) => { 
      state.comments.exerciseComments[exerciseName] = comment; 
    }),
    
    // Streak management
    setStreak: (streak) => set((state) => { state.streak = streak; }),
    setLastCompletedDate: (date) => set((state) => { state.lastCompletedDate = date; }),
    resetStreak: () => set((state) => { 
      state.streak = 0; 
      state.lastCompletedDate = null;
    }),
    
    // Metrics
    incrementTotalActiveSeconds: () => set((state) => { state.totalActiveSeconds += 1; }),
    incrementTotalSetsCompleted: () => set((state) => { state.totalSetsCompleted += 1; }),
    setSessionStartAt: (timestamp) => set((state) => { state.sessionStartAt = timestamp; }),
    setSessionEndAt: (timestamp) => set((state) => { state.sessionEndAt = timestamp; }),
    setWorkoutHistoryId: (id) => set((state) => { state.workoutHistoryId = id; }),
    
    // Loading states
    setProgressLoaded: (loaded) => set((state) => { state.progressLoaded = loaded; }),
    setStreakLoaded: (loaded) => set((state) => { state.streakLoaded = loaded; }),
    
    // State updates
    updateState: (updates) => set((state) => {
      Object.assign(state.state, updates);
    }),
    
    setCompletedExercises: (indexes) => set((state) => {
      state.state.completedExerciseIndexes = indexes;
    }),
  }))
);
