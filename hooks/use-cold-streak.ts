import { useCallback, useEffect, useState } from 'react';
import {
  loadColdStreakData,
  saveColdStreakData,
  resetColdStreakData,
  type ColdStreakData,
} from '@/services/database/cold-streak-repository';

interface ColdStreakState {
  points: number;
  consecutiveDays: number;
  canRestoreStreak: boolean;
  daysUntilNextPoint: number;
  isLoaded: boolean;
}

const DAYS_FOR_POINT = 6; // Earn 1 point every 6 consecutive days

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
    canRestoreStreak: false,
    daysUntilNextPoint: DAYS_FOR_POINT,
    isLoaded: false,
  });

  // Load data from storage
  const loadData = useCallback(async (): Promise<ColdStreakData> => {
    try {
      return await loadColdStreakData();
    } catch (error) {
      return { points: 0, consecutiveDays: 0 };
    }
  }, []);

  // Save data to storage
  const saveData = useCallback(async (data: ColdStreakData) => {
    try {
      await saveColdStreakData(data);
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Update consecutive days after a workout
  const recordWorkout = useCallback(async () => {
    const currentData = await loadData();

    let newConsecutiveDays = currentData.consecutiveDays + 1;
    let newPoints = currentData.points;

    // Award point every 6 consecutive days
    if (newConsecutiveDays > 0 && newConsecutiveDays % DAYS_FOR_POINT === 0) {
      newPoints += 1;
    }

    const newData: ColdStreakData = {
      consecutiveDays: newConsecutiveDays,
      points: newPoints,
    };

    await saveData(newData);

    // Update state
    updateStateFromData(newData);

    return newData;
  }, [loadData, saveData]);

  // Use a point to restore streak
  const useStreakRestore = useCallback(async (): Promise<boolean> => {
    const currentData = await loadData();

    // Can't use if no points
    if (currentData.points <= 0) {
      return false;
    }

    const newData: ColdStreakData = {
      ...currentData,
      points: currentData.points - 1,
    };

    await saveData(newData);

    // Update state
    updateStateFromData(newData);

    return true;
  }, [loadData, saveData]);

  // Reset consecutive days (when streak is broken without restoration)
  const resetConsecutiveDays = useCallback(async () => {
    const currentData = await loadData();

    const newData: ColdStreakData = {
      ...currentData,
      consecutiveDays: 0,
    };

    await saveData(newData);

    // Update state
    updateStateFromData(newData);
  }, [loadData, saveData]);

  // Update state from data
  const updateStateFromData = useCallback((data: ColdStreakData) => {
    const daysRemaining = DAYS_FOR_POINT - (data.consecutiveDays % DAYS_FOR_POINT);

    setState({
      points: data.points,
      consecutiveDays: data.consecutiveDays,
      canRestoreStreak: data.points > 0,
      daysUntilNextPoint: daysRemaining,
      isLoaded: true,
    });
  }, []);

  // Load initial data
  useEffect(() => {
    let mounted = true;

    (async () => {
      const data = await loadData();
      if (mounted) {
        updateStateFromData(data);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [loadData, updateStateFromData]);

  // Trigger update on workout recorded
  const handleWorkoutRecorded = useCallback(async () => {
    const data = await recordWorkout();
    updateStateFromData(data);
  }, [recordWorkout, updateStateFromData]);

  return {
    points: state.points,
    consecutiveDays: state.consecutiveDays,
    canRestoreStreak: state.canRestoreStreak,
    daysUntilNextPoint: state.daysUntilNextPoint,
    isLoaded: state.isLoaded,
    useStreakRestore,
    recordWorkout: handleWorkoutRecorded,
    resetConsecutiveDays,
  };
}
