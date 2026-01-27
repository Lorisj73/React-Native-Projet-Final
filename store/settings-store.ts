/**
 * Zustand store for user settings and preferences
 * Centralizes all settings-related state
 */

import type { CustomExerciseSettings } from "@/hooks/workout/types";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

interface RestDaySettings {
  isEnabled: boolean;
  restDay: number; // 0 = Sunday, 1 = Monday, etc.
}

interface NotificationSettings {
  isEnabled: boolean;
  hour: number; // 0-23
  minute: number; // 0-59
}

interface ExerciseCustomizations {
  [exerciseName: string]: CustomExerciseSettings;
}

interface SettingsState {
  // Exercise customizations
  exerciseCustomizations: ExerciseCustomizations;
  exerciseCustomizationsLoaded: boolean;

  // Rest day settings
  restDaySettings: RestDaySettings;
  restDaySettingsLoaded: boolean;

  // Notification settings
  notificationSettings: NotificationSettings;
  notificationSettingsLoaded: boolean;
  hasNotificationPermission: boolean;

  // Theme
  colorScheme: "light" | "dark" | "system";
}

interface SettingsActions {
  // Exercise customizations
  setExerciseCustomization: (
    exerciseName: string,
    settings: CustomExerciseSettings,
  ) => void;
  resetExerciseCustomization: (exerciseName: string) => void;
  resetAllExerciseCustomizations: () => void;
  loadExerciseCustomizations: () => Promise<void>;
  saveExerciseCustomizations: () => Promise<void>;

  // Rest day settings
  setRestDayEnabled: (enabled: boolean) => void;
  setRestDay: (day: number) => void;
  loadRestDaySettings: () => Promise<void>;
  saveRestDaySettings: () => Promise<void>;

  // Notification settings
  setNotificationsEnabled: (enabled: boolean) => void;
  setNotificationTime: (hour: number, minute: number) => void;
  setHasNotificationPermission: (hasPermission: boolean) => void;
  loadNotificationSettings: () => Promise<void>;
  saveNotificationSettings: () => Promise<void>;

  // Theme
  setColorScheme: (scheme: "light" | "dark" | "system") => void;
}

type SettingsStore = SettingsState & SettingsActions;

const EXERCISE_CUSTOMIZATIONS_KEY = "exercise_customizations";
const REST_DAY_SETTINGS_KEY = "rest_day_settings";
const NOTIFICATION_SETTINGS_KEY = "workout_notification_settings";

const initialState: SettingsState = {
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

  colorScheme: "system",
};

export const useSettingsStore = create<SettingsStore>()(
  immer((set, get) => ({
    ...initialState,

    // Exercise customizations
    setExerciseCustomization: (exerciseName, settings) =>
      set((state) => {
        state.exerciseCustomizations[exerciseName] = settings;
        // Auto-save
        setTimeout(() => get().saveExerciseCustomizations(), 0);
      }),

    resetExerciseCustomization: (exerciseName) =>
      set((state) => {
        delete state.exerciseCustomizations[exerciseName];
        // Auto-save
        setTimeout(() => get().saveExerciseCustomizations(), 0);
      }),

    resetAllExerciseCustomizations: () =>
      set((state) => {
        state.exerciseCustomizations = {};
        // Auto-save
        setTimeout(() => get().saveExerciseCustomizations(), 0);
      }),

    loadExerciseCustomizations: async () => {
      try {
        const stored = await AsyncStorage.getItem(EXERCISE_CUSTOMIZATIONS_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as ExerciseCustomizations;
          set((state) => {
            state.exerciseCustomizations = parsed;
            state.exerciseCustomizationsLoaded = true;
          });
        } else {
          set((state) => {
            state.exerciseCustomizationsLoaded = true;
          });
        }
      } catch (error) {
        console.error("Failed to load exercise customizations:", error);
        set((state) => {
          state.exerciseCustomizationsLoaded = true;
        });
      }
    },

    saveExerciseCustomizations: async () => {
      try {
        const { exerciseCustomizations } = get();
        await AsyncStorage.setItem(
          EXERCISE_CUSTOMIZATIONS_KEY,
          JSON.stringify(exerciseCustomizations),
        );
      } catch (error) {
        console.error("Failed to save exercise customizations:", error);
      }
    },

    // Rest day settings
    setRestDayEnabled: (enabled) =>
      set((state) => {
        state.restDaySettings.isEnabled = enabled;
        // Auto-save
        setTimeout(() => get().saveRestDaySettings(), 0);
      }),

    setRestDay: (day) =>
      set((state) => {
        state.restDaySettings.restDay = day;
        // Auto-save
        setTimeout(() => get().saveRestDaySettings(), 0);
      }),

    loadRestDaySettings: async () => {
      try {
        const stored = await AsyncStorage.getItem(REST_DAY_SETTINGS_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as RestDaySettings;
          set((state) => {
            state.restDaySettings = parsed;
            state.restDaySettingsLoaded = true;
          });
        } else {
          set((state) => {
            state.restDaySettingsLoaded = true;
          });
        }
      } catch (error) {
        console.error("Failed to load rest day settings:", error);
        set((state) => {
          state.restDaySettingsLoaded = true;
        });
      }
    },

    saveRestDaySettings: async () => {
      try {
        const { restDaySettings } = get();
        await AsyncStorage.setItem(
          REST_DAY_SETTINGS_KEY,
          JSON.stringify(restDaySettings),
        );
      } catch (error) {
        console.error("Failed to save rest day settings:", error);
      }
    },

    // Notification settings
    setNotificationsEnabled: (enabled) =>
      set((state) => {
        state.notificationSettings.isEnabled = enabled;
        // Auto-save
        setTimeout(() => get().saveNotificationSettings(), 0);
      }),

    setNotificationTime: (hour, minute) =>
      set((state) => {
        state.notificationSettings.hour = hour;
        state.notificationSettings.minute = minute;
        // Auto-save
        setTimeout(() => get().saveNotificationSettings(), 0);
      }),

    setHasNotificationPermission: (hasPermission) =>
      set((state) => {
        state.hasNotificationPermission = hasPermission;
      }),

    loadNotificationSettings: async () => {
      try {
        const stored = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as NotificationSettings;
          set((state) => {
            state.notificationSettings = parsed;
            state.notificationSettingsLoaded = true;
          });
        } else {
          set((state) => {
            state.notificationSettingsLoaded = true;
          });
        }
      } catch (error) {
        console.error("Failed to load notification settings:", error);
        set((state) => {
          state.notificationSettingsLoaded = true;
        });
      }
    },

    saveNotificationSettings: async () => {
      try {
        const { notificationSettings } = get();
        await AsyncStorage.setItem(
          NOTIFICATION_SETTINGS_KEY,
          JSON.stringify(notificationSettings),
        );
      } catch (error) {
        console.error("Failed to save notification settings:", error);
      }
    },

    // Theme
    setColorScheme: (scheme) =>
      set((state) => {
        state.colorScheme = scheme;
      }),
  })),
);
