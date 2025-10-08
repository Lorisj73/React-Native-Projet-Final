import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useRestDaySettings } from './use-rest-day-settings';

interface WorkoutNotificationSettings {
  isEnabled: boolean;
  hour: number; // 0-23
  minute: number; // 0-59
}

const NOTIFICATION_SETTINGS_KEY = 'workout_notification_settings';
const NOTIFICATION_IDENTIFIER = 'daily_workout_reminder';

const DEFAULT_SETTINGS: WorkoutNotificationSettings = {
  isEnabled: false,
  hour: 7,
  minute: 0,
};

// Configure how notifications are handled when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Hook to manage workout reminder notifications
 * Sends daily notifications at specified time, except on rest days
 */
export function useWorkoutNotifications() {
  const [settings, setSettings] = useState<WorkoutNotificationSettings>(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const restDaySettings = useRestDaySettings();

  // Request notification permissions
  const requestPermissions = useCallback(async (): Promise<boolean> => {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    const granted = finalStatus === 'granted';
    setHasPermission(granted);
    return granted;
  }, []);

  // Load settings from storage
  const loadSettings = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as WorkoutNotificationSettings;
        setSettings(parsed);
      }
    } catch (error) {
      // Ignore errors, use default settings
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save settings to storage
  const saveSettings = useCallback(async (newSettings: WorkoutNotificationSettings) => {
    try {
      await AsyncStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      // Ignore save errors
    }
  }, []);

  // Cancel existing notification
  const cancelNotification = useCallback(async () => {
    try {
      await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_IDENTIFIER);
    } catch (error) {
      // Ignore cancellation errors
    }
  }, []);

  // Schedule daily notification (skipping rest days)
  const scheduleNotification = useCallback(async (hour: number, minute: number) => {
    if (!hasPermission) {
      return false;
    }

    try {
      // Cancel existing notification first
      await cancelNotification();

      await Notifications.scheduleNotificationAsync({
        identifier: NOTIFICATION_IDENTIFIER,
        content: {
          title: "💪 Workout Time!",
          body: "Time for your daily workout. Let's build that streak!",
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
          hour: hour,
          minute: minute,
          repeats: true,
        },
      });

      return true;
    } catch (error) {
      return false;
    }
  }, [hasPermission, cancelNotification]);

  // Enable notifications
  const enableNotifications = useCallback(async (hour: number, minute: number) => {
    const hasPerms = await requestPermissions();
    if (!hasPerms) {
      return false;
    }

    const success = await scheduleNotification(hour, minute);
    if (success) {
      const newSettings: WorkoutNotificationSettings = {
        isEnabled: true,
        hour,
        minute,
      };
      await saveSettings(newSettings);
    }
    return success;
  }, [requestPermissions, scheduleNotification, saveSettings]);

  // Disable notifications
  const disableNotifications = useCallback(async () => {
    await cancelNotification();
    const newSettings: WorkoutNotificationSettings = {
      ...settings,
      isEnabled: false,
    };
    await saveSettings(newSettings);
  }, [cancelNotification, settings, saveSettings]);

  // Update notification time
  const updateNotificationTime = useCallback(async (hour: number, minute: number) => {
    if (settings.isEnabled) {
      const success = await scheduleNotification(hour, minute);
      if (success) {
        const newSettings: WorkoutNotificationSettings = {
          isEnabled: true,
          hour,
          minute,
        };
        await saveSettings(newSettings);
      }
      return success;
    }
    return false;
  }, [settings.isEnabled, scheduleNotification, saveSettings]);

  // Toggle notifications on/off
  const toggleNotifications = useCallback(async () => {
    if (settings.isEnabled) {
      await disableNotifications();
    } else {
      return await enableNotifications(settings.hour, settings.minute);
    }
    return true;
  }, [settings.isEnabled, settings.hour, settings.minute, disableNotifications, enableNotifications]);

  // Format time for display
  const formatTime = useCallback((hour: number, minute: number): string => {
    const h = hour.toString().padStart(2, '0');
    const m = minute.toString().padStart(2, '0');
    return `${h}:${m}`;
  }, []);

  // Get display time
  const getDisplayTime = useCallback((): string => {
    return formatTime(settings.hour, settings.minute);
  }, [settings.hour, settings.minute, formatTime]);

  // Load settings and check permissions on mount
  useEffect(() => {
    void loadSettings();
    void requestPermissions();
  }, [loadSettings, requestPermissions]);

  // Reschedule notifications when rest day settings change
  useEffect(() => {
    if (isLoaded && settings.isEnabled && hasPermission && restDaySettings.isLoaded) {
      void scheduleNotification(settings.hour, settings.minute);
    }
  }, [isLoaded, settings.isEnabled, settings.hour, settings.minute, hasPermission, restDaySettings.isLoaded, restDaySettings.settings, scheduleNotification]);

  return {
    // State
    settings,
    isLoaded,
    hasPermission,

    // Actions
    enableNotifications,
    disableNotifications,
    updateNotificationTime,
    toggleNotifications,
    requestPermissions,

    // Utilities
    formatTime,
    getDisplayTime,
  };
}
