/**
 * Workout notifications hook with Zustand store
 */

import { useEffect } from 'react';
import { useSettingsStore } from '@/store';

/**
 * Hook for managing workout notifications with Zustand
 * No-op implementation: keeps the same API but does not request permissions or schedule notifications
 */
export function useWorkoutNotificationsStore() {
  const settingsStore = useSettingsStore();
  
  // Load settings on mount
  useEffect(() => {
    if (!settingsStore.notificationSettingsLoaded) {
      settingsStore.loadNotificationSettings();
    }
  }, []);
  
  const requestPermissions = async () => false;
  
  const enableNotifications = async (hour: number, minute: number) => {
    settingsStore.setNotificationTime(hour, minute);
    settingsStore.setNotificationsEnabled(true);
    return false; // No actual scheduling
  };
  
  const disableNotifications = async () => {
    settingsStore.setNotificationsEnabled(false);
  };
  
  const updateNotificationTime = async (hour: number, minute: number) => {
    if (!settingsStore.notificationSettings.isEnabled) return false;
    settingsStore.setNotificationTime(hour, minute);
    return false; // No actual scheduling
  };
  
  const toggleNotifications = async () => {
    if (settingsStore.notificationSettings.isEnabled) {
      await disableNotifications();
      return true;
    } else {
      return await enableNotifications(
        settingsStore.notificationSettings.hour,
        settingsStore.notificationSettings.minute
      );
    }
  };
  
  const formatTime = (hour: number, minute: number) => 
    `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  
  const getDisplayTime = () => 
    formatTime(
      settingsStore.notificationSettings.hour,
      settingsStore.notificationSettings.minute
    );
  
  return {
    settings: settingsStore.notificationSettings,
    isLoaded: settingsStore.notificationSettingsLoaded,
    hasPermission: settingsStore.hasNotificationPermission,
    enableNotifications,
    disableNotifications,
    updateNotificationTime,
    toggleNotifications,
    requestPermissions,
    formatTime,
    getDisplayTime,
  };
}
