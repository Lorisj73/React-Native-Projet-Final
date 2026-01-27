/**
 * Rest day settings hook with Zustand store
 */

import { useEffect } from 'react';
import { useSettingsStore } from '@/store';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const DAY_NAMES = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];

/**
 * Hook for managing rest day settings with Zustand
 */
export function useRestDaySettingsStore() {
  const settingsStore = useSettingsStore();
  
  // Load settings on mount
  useEffect(() => {
    if (!settingsStore.restDaySettingsLoaded) {
      settingsStore.loadRestDaySettings();
    }
  }, []);
  
  const setRestDay = (day: DayOfWeek) => {
    settingsStore.setRestDay(day);
  };
  
  const toggleEnabled = () => {
    settingsStore.setRestDayEnabled(!settingsStore.restDaySettings.isEnabled);
  };
  
  const getDayName = (day: DayOfWeek): string => {
    return DAY_NAMES[day];
  };
  
  return {
    settings: settingsStore.restDaySettings,
    isLoaded: settingsStore.restDaySettingsLoaded,
    setRestDay,
    toggleEnabled,
    getDayName,
  };
}
