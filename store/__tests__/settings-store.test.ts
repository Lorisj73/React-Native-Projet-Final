/**
 * Tests for Settings Store
 */

import { useSettingsStore } from '../settings-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage');

describe('Settings Store', () => {
  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
    
    // Reset store to initial state
    useSettingsStore.setState({
      exerciseCustomizations: {},
      exerciseCustomizationsLoaded: false,
      restDaySettings: {
        isEnabled: false,
        restDay: 0,
      },
      restDaySettingsLoaded: false,
      notificationSettings: {
        isEnabled: false,
        hour: 7,
        minute: 0,
      },
      notificationSettingsLoaded: false,
      hasNotificationPermission: false,
      colorScheme: 'system',
    });
  });

  describe('Exercise Customizations', () => {
    it('should set exercise customization', async () => {
      const { setExerciseCustomization } = useSettingsStore.getState();
      
      const settings = {
        mode: 'repetition' as const,
        sets: 5,
        repetitionsPerSet: 15,
        standardRestSeconds: 90,
        longRestSeconds: 180,
      };
      
      setExerciseCustomization('Push-ups', settings);
      
      // Wait for auto-save
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().exerciseCustomizations['Push-ups']).toEqual(settings);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'exercise_customizations',
        expect.stringContaining('Push-ups')
      );
    });

    it('should reset exercise customization', async () => {
      const { setExerciseCustomization, resetExerciseCustomization } = useSettingsStore.getState();
      
      setExerciseCustomization('Push-ups', {
        mode: 'repetition',
        sets: 5,
        repetitionsPerSet: 15,
        standardRestSeconds: 90,
        longRestSeconds: 180,
      });
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      resetExerciseCustomization('Push-ups');
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().exerciseCustomizations['Push-ups']).toBeUndefined();
    });

    it('should reset all exercise customizations', async () => {
      const { setExerciseCustomization, resetAllExerciseCustomizations } = useSettingsStore.getState();
      
      setExerciseCustomization('Push-ups', {
        mode: 'repetition',
        sets: 5,
        repetitionsPerSet: 15,
        standardRestSeconds: 90,
        longRestSeconds: 180,
      });
      
      setExerciseCustomization('Pull-ups', {
        mode: 'repetition',
        sets: 3,
        repetitionsPerSet: 8,
        standardRestSeconds: 120,
        longRestSeconds: 180,
      });
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      resetAllExerciseCustomizations();
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().exerciseCustomizations).toEqual({});
    });

    it('should load exercise customizations', async () => {
      const mockData = {
        'Push-ups': {
          mode: 'repetition',
          sets: 5,
          repetitionsPerSet: 15,
          standardRestSeconds: 90,
          longRestSeconds: 180,
        },
      };
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(mockData));
      
      const { loadExerciseCustomizations } = useSettingsStore.getState();
      await loadExerciseCustomizations();
      
      expect(useSettingsStore.getState().exerciseCustomizations).toEqual(mockData);
      expect(useSettingsStore.getState().exerciseCustomizationsLoaded).toBe(true);
    });

    it('should handle missing customizations on load', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);
      
      const { loadExerciseCustomizations } = useSettingsStore.getState();
      await loadExerciseCustomizations();
      
      expect(useSettingsStore.getState().exerciseCustomizationsLoaded).toBe(true);
      expect(useSettingsStore.getState().exerciseCustomizations).toEqual({});
    });
  });

  describe('Rest Day Settings', () => {
    it('should set rest day enabled', async () => {
      const { setRestDayEnabled } = useSettingsStore.getState();
      
      setRestDayEnabled(true);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().restDaySettings.isEnabled).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should set rest day', async () => {
      const { setRestDay } = useSettingsStore.getState();
      
      setRestDay(3); // Wednesday
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().restDaySettings.restDay).toBe(3);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should load rest day settings', async () => {
      const mockSettings = {
        isEnabled: true,
        restDay: 6, // Saturday
      };
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(mockSettings));
      
      const { loadRestDaySettings } = useSettingsStore.getState();
      await loadRestDaySettings();
      
      expect(useSettingsStore.getState().restDaySettings).toEqual(mockSettings);
      expect(useSettingsStore.getState().restDaySettingsLoaded).toBe(true);
    });

    it('should handle missing rest day settings on load', async () => {
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(null);
      
      const { loadRestDaySettings } = useSettingsStore.getState();
      await loadRestDaySettings();
      
      expect(useSettingsStore.getState().restDaySettingsLoaded).toBe(true);
    });
  });

  describe('Notification Settings', () => {
    it('should set notifications enabled', async () => {
      const { setNotificationsEnabled } = useSettingsStore.getState();
      
      setNotificationsEnabled(true);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().notificationSettings.isEnabled).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should set notification time', async () => {
      const { setNotificationTime } = useSettingsStore.getState();
      
      setNotificationTime(14, 30);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      expect(useSettingsStore.getState().notificationSettings.hour).toBe(14);
      expect(useSettingsStore.getState().notificationSettings.minute).toBe(30);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it('should set notification permission', () => {
      const { setHasNotificationPermission } = useSettingsStore.getState();
      
      setHasNotificationPermission(true);
      
      expect(useSettingsStore.getState().hasNotificationPermission).toBe(true);
    });

    it('should load notification settings', async () => {
      const mockSettings = {
        isEnabled: true,
        hour: 8,
        minute: 30,
      };
      
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(JSON.stringify(mockSettings));
      
      const { loadNotificationSettings } = useSettingsStore.getState();
      await loadNotificationSettings();
      
      expect(useSettingsStore.getState().notificationSettings).toEqual(mockSettings);
      expect(useSettingsStore.getState().notificationSettingsLoaded).toBe(true);
    });
  });

  describe('Theme', () => {
    it('should set color scheme', () => {
      const { setColorScheme } = useSettingsStore.getState();
      
      setColorScheme('dark');
      expect(useSettingsStore.getState().colorScheme).toBe('dark');
      
      setColorScheme('light');
      expect(useSettingsStore.getState().colorScheme).toBe('light');
      
      setColorScheme('system');
      expect(useSettingsStore.getState().colorScheme).toBe('system');
    });
  });

  describe('Error Handling', () => {
    it('should handle save errors gracefully', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('Save failed'));
      
      const { setRestDay } = useSettingsStore.getState();
      setRestDay(1);
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Should not throw
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('should handle load errors gracefully', async () => {
      const consoleError = jest.spyOn(console, 'error').mockImplementation();
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('Load failed'));
      
      const { loadRestDaySettings } = useSettingsStore.getState();
      await loadRestDaySettings();
      
      // Should still mark as loaded
      expect(useSettingsStore.getState().restDaySettingsLoaded).toBe(true);
      consoleError.mockRestore();
    });
  });
});
