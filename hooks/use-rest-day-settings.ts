import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 1 = Monday, etc.

interface RestDaySettings {
  restDay: DayOfWeek | null; // null means no rest day set
  isEnabled: boolean;
}

const REST_DAY_SETTINGS_KEY = 'rest_day_settings';

const DEFAULT_SETTINGS: RestDaySettings = {
  restDay: null,
  isEnabled: false,
};

const DAYS_OF_WEEK = [
  { id: 0 as DayOfWeek, name: 'Sunday', shortName: 'SUN' },
  { id: 1 as DayOfWeek, name: 'Monday', shortName: 'MON' },
  { id: 2 as DayOfWeek, name: 'Tuesday', shortName: 'TUE' },
  { id: 3 as DayOfWeek, name: 'Wednesday', shortName: 'WED' },
  { id: 4 as DayOfWeek, name: 'Thursday', shortName: 'THU' },
  { id: 5 as DayOfWeek, name: 'Friday', shortName: 'FRI' },
  { id: 6 as DayOfWeek, name: 'Saturday', shortName: 'SAT' },
];

/**
 * Hook to manage rest day settings
 * Allows users to set which day of the week is their rest day
 * On rest days, not doing exercise won't reset the streak
 */
export function useRestDaySettings() {
  const [settings, setSettings] = useState<RestDaySettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load settings from storage
  const loadSettings = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(REST_DAY_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as RestDaySettings;
        setSettings(parsed);
      }
    } catch (error) {
      // Ignore errors, use default settings
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save settings to storage
  const saveSettings = useCallback(async (newSettings: RestDaySettings) => {
    try {
      await AsyncStorage.setItem(REST_DAY_SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Set rest day
  const setRestDay = useCallback((day: DayOfWeek | null) => {
    const newSettings: RestDaySettings = {
      ...settings,
      restDay: day,
      isEnabled: day !== null,
    };
    void saveSettings(newSettings);
  }, [settings, saveSettings]);

  // Toggle rest day feature on/off
  const toggleRestDay = useCallback(() => {
    const newSettings: RestDaySettings = {
      ...settings,
      isEnabled: !settings.isEnabled,
    };
    void saveSettings(newSettings);
  }, [settings, saveSettings]);

  // Check if a given date string (YYYY-MM-DD) is a rest day
  const isRestDay = useCallback((dateString: string): boolean => {
    if (!settings.isEnabled || settings.restDay === null) {
      return false;
    }

    try {
      const date = new Date(dateString + 'T00:00:00.000Z');
      return date.getUTCDay() === settings.restDay;
    } catch {
      return false;
    }
  }, [settings.isEnabled, settings.restDay]);

  // Check if today is a rest day
  const isTodayRestDay = useCallback((): boolean => {
    if (!settings.isEnabled || settings.restDay === null) {
      return false;
    }

    const today = new Date();
    return today.getDay() === settings.restDay;
  }, [settings.isEnabled, settings.restDay]);

  // Get the name of the current rest day
  const getRestDayName = useCallback((): string | null => {
    if (!settings.isEnabled || settings.restDay === null) {
      return null;
    }

    const day = DAYS_OF_WEEK.find(d => d.id === settings.restDay);
    return day?.name || null;
  }, [settings.isEnabled, settings.restDay]);

  // Load settings on mount
  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  return {
    // State
    settings,
    isLoaded,

    // Actions
    setRestDay,
    toggleRestDay,

    // Utilities
    isRestDay,
    isTodayRestDay,
    getRestDayName,

    // Constants for UI
    DAYS_OF_WEEK,
  };
}
