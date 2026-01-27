/**
 * Exercise customization hook with Zustand store
 */

import { useEffect, useMemo } from 'react';
import { useSettingsStore } from '@/store';
import type { WorkoutExercise, CustomExerciseSettings } from '@/hooks/workout/types';
import { EXERCISES } from '@/hooks/workout/types';

export interface EnhancedCustomExercise extends WorkoutExercise {
  isCustomized: boolean;
}

/**
 * Hook for managing exercise customizations with Zustand
 */
export function useExerciseCustomizationStore() {
  const settingsStore = useSettingsStore();
  
  // Load customizations on mount
  useEffect(() => {
    if (!settingsStore.exerciseCustomizationsLoaded) {
      settingsStore.loadExerciseCustomizations();
    }
  }, []);
  
  const getEffectiveExercise = (exerciseName: string): EnhancedCustomExercise => {
    const baseExercise = EXERCISES.find(ex => ex.name === exerciseName);
    if (!baseExercise) {
      throw new Error(`Exercise not found: ${exerciseName}`);
    }
    
    const customization = settingsStore.exerciseCustomizations[exerciseName];
    
    if (customization) {
      return {
        ...baseExercise,
        ...customization,
        isCustomized: true,
      };
    }
    
    return {
      ...baseExercise,
      isCustomized: false,
    };
  };
  
  const getExercisesWithCustomizations = (): EnhancedCustomExercise[] => {
    return EXERCISES.map(ex => getEffectiveExercise(ex.name));
  };
  
  const customizeExercise = (exerciseName: string, settings: CustomExerciseSettings) => {
    settingsStore.setExerciseCustomization(exerciseName, settings);
  };
  
  const resetCustomization = (exerciseName: string) => {
    settingsStore.resetExerciseCustomization(exerciseName);
  };
  
  const resetAllCustomizations = () => {
    settingsStore.resetAllExerciseCustomizations();
  };
  
  return {
    getEffectiveExercise,
    getExercisesWithCustomizations,
    customizeExercise,
    resetCustomization,
    resetAllCustomizations,
    isLoaded: settingsStore.exerciseCustomizationsLoaded,
  };
}
