import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface WorkoutNotificationSettings {
  isEnabled: boolean;
  hour: number; // 0-23
  minute: number; // 0-59
}

const NOTIFICATION_SETTINGS_KEY = 'workout_notification_settings';

const DEFAULT_SETTINGS: WorkoutNotificationSettings = {
  isEnabled: false,
  hour: 7,
  minute: 0,
};

// No-op implementation: keeps the same API but does not request permissions or schedule notifications
export function useWorkoutNotifications() {
  const [settings, setSettings] = useState<WorkoutNotificationSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasPermission] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as WorkoutNotificationSettings;
        setSettings(parsed);
      }
    } catch {}
    setIsLoaded(true);
  }, []);

  const saveSettings = useCallback(async (newSettings: WorkoutNotificationSettings) => {
    try {
      await AsyncStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch {}
  }, []);

  const requestPermissions = useCallback(async () => false, []);
  const enableNotifications = useCallback(async (hour: number, minute: number) => {
    const newSettings: WorkoutNotificationSettings = { isEnabled: true, hour, minute };
    await saveSettings(newSettings);
    return false; // No scheduling
  }, [saveSettings]);
  const disableNotifications = useCallback(async () => {
    const newSettings: WorkoutNotificationSettings = { ...settings, isEnabled: false };
    await saveSettings(newSettings);
  }, [saveSettings, settings]);
  const updateNotificationTime = useCallback(async (hour: number, minute: number) => {
    if (!settings.isEnabled) return false;
    const newSettings: WorkoutNotificationSettings = { isEnabled: true, hour, minute };
    await saveSettings(newSettings);
    return false; // No scheduling
  }, [saveSettings, settings.isEnabled]);
  const toggleNotifications = useCallback(async () => {
    if (settings.isEnabled) {
      await disableNotifications();
      return true;
    } else {
      return await enableNotifications(settings.hour, settings.minute);
    }
  }, [disableNotifications, enableNotifications, settings.hour, settings.isEnabled, settings.minute]);

  const formatTime = useCallback((hour: number, minute: number) => `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`, []);
  const getDisplayTime = useCallback(() => formatTime(settings.hour, settings.minute), [formatTime, settings.hour, settings.minute]);

  useEffect(() => { void loadSettings(); }, [loadSettings]);

  return {
    settings,
    isLoaded,
    hasPermission,
    enableNotifications,
    disableNotifications,
    updateNotificationTime,
    toggleNotifications,
    requestPermissions,
    formatTime,
    getDisplayTime,
  };
}
