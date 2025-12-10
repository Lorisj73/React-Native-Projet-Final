import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EXERCISES, WorkoutExercise, ExerciseMode, CustomExerciseSettings } from './workout/types';

export interface EnhancedCustomExercise {
  originalName: string;
  customName: string;
  settings: CustomExerciseSettings;
}

interface ExerciseCustomizationState {
  customNames: Record<string, string>;
  customSettings: Record<string, CustomExerciseSettings>;
  isLoaded: boolean;
}

const CUSTOM_EXERCISES_KEY = 'custom_exercise_names';
const CUSTOM_SETTINGS_KEY = 'custom_exercise_settings';

const DEFAULT_STATE: ExerciseCustomizationState = {
  customNames: {},
  customSettings: {},
  isLoaded: false,
};

/**
 * Enhanced hook to manage custom exercise names and settings
 * Allows users to customize names, mode, sets, time, and rest periods
 */
export function useExerciseCustomization() {
  const [state, setState] = useState<ExerciseCustomizationState>(DEFAULT_STATE);

  // Load custom data from storage
  const loadCustomData = useCallback(async () => {
    try {
      const [storedNames, storedSettings] = await Promise.all([
        AsyncStorage.getItem(CUSTOM_EXERCISES_KEY),
        AsyncStorage.getItem(CUSTOM_SETTINGS_KEY),
      ]);

      const customNames = storedNames ? JSON.parse(storedNames) as Record<string, string> : {};
      const customSettings = storedSettings ? JSON.parse(storedSettings) as Record<string, CustomExerciseSettings> : {};

      setState({
        customNames,
        customSettings,
        isLoaded: true,
      });
    } catch (error) {
      setState(prev => ({ ...prev, isLoaded: true }));
    }
  }, []);

  // Save custom names to storage
  const saveCustomNames = useCallback(async (customNames: Record<string, string>) => {
    try {
      await AsyncStorage.setItem(CUSTOM_EXERCISES_KEY, JSON.stringify(customNames));
      setState(prev => ({ ...prev, customNames }));
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Save custom settings to storage
  const saveCustomSettings = useCallback(async (customSettings: Record<string, CustomExerciseSettings>) => {
    try {
      await AsyncStorage.setItem(CUSTOM_SETTINGS_KEY, JSON.stringify(customSettings));
      setState(prev => ({ ...prev, customSettings }));
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Set custom name for an exercise
  const setCustomName = useCallback((originalName: string, customName: string) => {
    const trimmedName = customName.trim();
    const newCustomNames = { ...state.customNames };

    if (trimmedName === '' || trimmedName === originalName) {
      // Remove custom name if empty or same as original
      delete newCustomNames[originalName];
    } else {
      newCustomNames[originalName] = trimmedName;
    }

    void saveCustomNames(newCustomNames);
  }, [state.customNames, saveCustomNames]);

  // Set custom settings for an exercise
  const setCustomSettings = useCallback((originalName: string, settings: CustomExerciseSettings) => {
    const newCustomSettings = { ...state.customSettings };
    newCustomSettings[originalName] = settings;
    void saveCustomSettings(newCustomSettings);
  }, [state.customSettings, saveCustomSettings]);

  // Set exercise mode
  const setExerciseMode = useCallback((originalName: string, mode: ExerciseMode) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    const newSettings: CustomExerciseSettings = {
      ...currentSettings,
      mode,
      // Set default timePerSet for time mode if not already set
      timePerSet: mode === 'time' && !currentSettings.timePerSet ? 30 : currentSettings.timePerSet,
      // Set default repetitionsPerSet for repetition mode if not already set
      repetitionsPerSet: mode === 'repetition' && !currentSettings.repetitionsPerSet ? 10 : currentSettings.repetitionsPerSet,
    };

    setCustomSettings(originalName, newSettings);
  }, [state.customSettings, setCustomSettings]);

  // Set number of sets
  const setSets = useCallback((originalName: string, sets: number) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise || sets < 1) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    setCustomSettings(originalName, { ...currentSettings, sets });
  }, [state.customSettings, setCustomSettings]);

  // Set repetitions per set (for repetition mode)
  const setRepetitionsPerSet = useCallback((originalName: string, repetitionsPerSet: number) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise || repetitionsPerSet < 1) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    setCustomSettings(originalName, { ...currentSettings, repetitionsPerSet });
  }, [state.customSettings, setCustomSettings]);

  // Set time per set (for time mode)
  const setTimePerSet = useCallback((originalName: string, timePerSet: number) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise || timePerSet < 1) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    setCustomSettings(originalName, { ...currentSettings, timePerSet });
  }, [state.customSettings, setCustomSettings]);

  // Set standard rest time
  const setStandardRest = useCallback((originalName: string, standardRestSeconds: number) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise || standardRestSeconds < 0) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    setCustomSettings(originalName, { ...currentSettings, standardRestSeconds });
  }, [state.customSettings, setCustomSettings]);

  // Set long rest time
  const setLongRest = useCallback((originalName: string, longRestSeconds: number) => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise || longRestSeconds < 0) return;

    const currentSettings = state.customSettings[originalName] || {
      mode: originalExercise.mode,
      sets: originalExercise.sets,
      repetitionsPerSet: originalExercise.repetitionsPerSet,
      timePerSet: originalExercise.timePerSet,
      standardRestSeconds: originalExercise.standardRestSeconds,
      longRestSeconds: originalExercise.longRestSeconds,
    };

    setCustomSettings(originalName, { ...currentSettings, longRestSeconds });
  }, [state.customSettings, setCustomSettings]);

  // Get display name for an exercise (custom or original)
  const getDisplayName = useCallback((originalName: string): string => {
    return state.customNames[originalName] || originalName;
  }, [state.customNames]);

  // Get effective exercise (with custom settings applied)
  const getEffectiveExercise = useCallback((originalName: string): WorkoutExercise => {
    const originalExercise = EXERCISES.find(ex => ex.name === originalName);
    if (!originalExercise) {
      throw new Error(`Exercise not found: ${originalName}`);
    }

    const customSettings = state.customSettings[originalName];
    if (!customSettings) {
      return originalExercise;
    }

    return {
      ...originalExercise,
      mode: customSettings.mode,
      sets: customSettings.sets,
      repetitionsPerSet: customSettings.repetitionsPerSet,
      timePerSet: customSettings.timePerSet,
      standardRestSeconds: customSettings.standardRestSeconds,
      longRestSeconds: customSettings.longRestSeconds,
    };
  }, [state.customSettings]);

  // Get all exercises with their display names and settings
  const getExercisesWithCustomizations = useCallback(() => {
    return EXERCISES.map(exercise => {
      const effectiveExercise = getEffectiveExercise(exercise.name);
      return {
        original: exercise,
        effective: effectiveExercise,
        displayName: getDisplayName(exercise.name),
        isNameCustomized: state.customNames[exercise.name] !== undefined,
        isSettingsCustomized: state.customSettings[exercise.name] !== undefined,
      };
    });
  }, [getDisplayName, getEffectiveExercise, state.customNames, state.customSettings]);

  // Check if exercise has custom settings
  const hasCustomSettings = useCallback((originalName: string): boolean => {
    return state.customSettings[originalName] !== undefined;
  }, [state.customSettings]);

  // Reset all customizations for an exercise
  const resetExercise = useCallback((originalName: string) => {
    const newCustomNames = { ...state.customNames };
    const newCustomSettings = { ...state.customSettings };

    delete newCustomNames[originalName];
    delete newCustomSettings[originalName];

    void Promise.all([
      saveCustomNames(newCustomNames),
      saveCustomSettings(newCustomSettings),
    ]);
  }, [state.customNames, state.customSettings, saveCustomNames, saveCustomSettings]);

  // Reset only name customization
  const resetExerciseName = useCallback((originalName: string) => {
    const newCustomNames = { ...state.customNames };
    delete newCustomNames[originalName];
    void saveCustomNames(newCustomNames);
  }, [state.customNames, saveCustomNames]);

  // Reset only settings customization
  const resetExerciseSettings = useCallback((originalName: string) => {
    const newCustomSettings = { ...state.customSettings };
    delete newCustomSettings[originalName];
    void saveCustomSettings(newCustomSettings);
  }, [state.customSettings, saveCustomSettings]);

  // Reset all customizations
  const resetAllCustomizations = useCallback(async () => {
    await Promise.all([
      saveCustomNames({}),
      saveCustomSettings({}),
    ]);
  }, [saveCustomNames, saveCustomSettings]);

  // Load custom data on mount
  useEffect(() => {
    void loadCustomData();
  }, [loadCustomData]);

  return {
    // State
    customNames: state.customNames,
    customSettings: state.customSettings,
    isLoaded: state.isLoaded,

    // Name actions
    setCustomName,
    resetExerciseName,

    // Settings actions
    setExerciseMode,
    setSets,
    setRepetitionsPerSet,
    setTimePerSet,
    setStandardRest,
    setLongRest,
    setCustomSettings,
    resetExerciseSettings,

    // Combined actions
    resetExercise,
    resetAllCustomizations,

    // Utils
    getDisplayName,
    getEffectiveExercise,
    getExercisesWithCustomizations,
    hasCustomSettings,
  };
}
