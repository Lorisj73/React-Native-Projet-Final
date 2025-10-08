import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getTodayString } from './workout/types';

export interface ColdStreakData {
  points: number;
  consecutiveDays: number;
  lastWorkoutDate: string | null;
  streakRestoredToday: boolean;
}

interface ColdStreakState {
  points: number;
  consecutiveDays: number;
  canEarnPointToday: boolean;
  canRestoreStreak: boolean;
  daysUntilNextPoint: number;
  lastWorkoutDate: string | null;
  streakRestoredToday: boolean;
  isLoaded: boolean;
}

const COLD_STREAK_KEY = 'cold_streak_data';
const DAYS_FOR_POINT = 6; // Earn 1 point every 6 consecutive days

const DEFAULT_DATA: ColdStreakData = {
  points: 0,
  consecutiveDays: 0,
  lastWorkoutDate: null,
  streakRestoredToday: false,
};

/**
 * Cold streak system like Duolingo
 * - Earn 1 point for every 6 consecutive workout days
 * - Use 1 point to restore a broken streak
 * - Points are precious and earned through consistency
 */
export function useColdStreak() {
  const [state, setState] = useState<ColdStreakState>({
    points: 0,
    consecutiveDays: 0,
    canEarnPointToday: false,
    canRestoreStreak: false,
    daysUntilNextPoint: DAYS_FOR_POINT,
    lastWorkoutDate: null,
    streakRestoredToday: false,
    isLoaded: false,
  });

  // Load data from storage
  const loadData = useCallback(async (): Promise<ColdStreakData> => {
    try {
      const stored = await AsyncStorage.getItem(COLD_STREAK_KEY);
      if (stored) {
        const data = JSON.parse(stored) as ColdStreakData;
        return data;
      }
    } catch (error) {
      // Ignore errors
    }
    return DEFAULT_DATA;
  }, []);

  // Save data to storage
  const saveData = useCallback(async (data: ColdStreakData) => {
    try {
      await AsyncStorage.setItem(COLD_STREAK_KEY, JSON.stringify(data));
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Check if two dates are consecutive (ignoring rest days)
  const isConsecutiveDay = useCallback((lastDate: string | null, currentDate: string): boolean => {
    if (!lastDate) return true; // First workout counts as consecutive

    try {
      const last = new Date(lastDate + 'T00:00:00.000Z');
      const current = new Date(currentDate + 'T00:00:00.000Z');
      const diffMs = current.getTime() - last.getTime();
      const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

      return diffDays === 1; // Exactly one day difference
    } catch {
      return false;
    }
  }, []);

  // Update consecutive days after a workout
  const recordWorkout = useCallback(async () => {
    const today = getTodayString();
    const currentData = await loadData();

    // Don't record multiple times per day
    if (currentData.lastWorkoutDate === today) {
      return currentData;
    }

    let newConsecutiveDays = 1;
    let newPoints = currentData.points;

    // Check if this continues a streak
    if (isConsecutiveDay(currentData.lastWorkoutDate, today)) {
      newConsecutiveDays = currentData.consecutiveDays + 1;
    }

    // Award point every 6 consecutive days
    if (newConsecutiveDays > 0 && newConsecutiveDays % DAYS_FOR_POINT === 0) {
      newPoints += 1;
    }

    const newData: ColdStreakData = {
      ...currentData,
      consecutiveDays: newConsecutiveDays,
      points: newPoints,
      lastWorkoutDate: today,
      streakRestoredToday: false, // Reset daily
    };

    await saveData(newData);
    return newData;
  }, [loadData, saveData, isConsecutiveDay]);

  // Use a point to restore streak
  const useStreakRestore = useCallback(async (): Promise<boolean> => {
    const currentData = await loadData();
    const today = getTodayString();

    // Can't use if no points or already used today
    if (currentData.points <= 0 || currentData.streakRestoredToday) {
      return false;
    }

    const newData: ColdStreakData = {
      ...currentData,
      points: currentData.points - 1,
      streakRestoredToday: true,
    };

    await saveData(newData);

    // Update state
    setState(prev => ({
      ...prev,
      points: newData.points,
      streakRestoredToday: true,
      canRestoreStreak: newData.points > 0 && !newData.streakRestoredToday,
    }));

    return true;
  }, [loadData, saveData]);

  // Reset consecutive days (when streak is broken without restoration)
  const resetConsecutiveDays = useCallback(async () => {
    const currentData = await loadData();

    const newData: ColdStreakData = {
      ...currentData,
      consecutiveDays: 0,
      lastWorkoutDate: null,
    };

    await saveData(newData);
  }, [loadData, saveData]);

  // Update state from loaded data
  const updateStateFromData = useCallback((data: ColdStreakData) => {
    const today = getTodayString();
    const daysUntilNextPoint = DAYS_FOR_POINT - (data.consecutiveDays % DAYS_FOR_POINT);
    const actualDaysUntilNext = daysUntilNextPoint === DAYS_FOR_POINT ? DAYS_FOR_POINT : daysUntilNextPoint;

    setState({
      points: data.points,
      consecutiveDays: data.consecutiveDays,
      canEarnPointToday: data.lastWorkoutDate !== today,
      canRestoreStreak: data.points > 0 && !data.streakRestoredToday,
      daysUntilNextPoint: actualDaysUntilNext,
      lastWorkoutDate: data.lastWorkoutDate,
      streakRestoredToday: data.streakRestoredToday,
      isLoaded: true,
    });
  }, []);

  // Initialize data on mount
  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      const data = await loadData();
      if (mounted) {
        updateStateFromData(data);
      }
    };

    void initialize();

    return () => {
      mounted = false;
    };
  }, [loadData, updateStateFromData]);

  // Refresh state (call after workout completion)
  const refreshState = useCallback(async () => {
    const data = await recordWorkout();
    updateStateFromData(data);
    return data;
  }, [recordWorkout, updateStateFromData]);

  return {
    // State
    ...state,

    // Actions
    recordWorkout: refreshState,
    useStreakRestore,
    resetConsecutiveDays,

    // Utils
    DAYS_FOR_POINT,
  };
}
