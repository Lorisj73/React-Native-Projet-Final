import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  EXERCISES,
  todayKey,
  STREAK_KEY,
  LAST_DONE_KEY,
  isYesterday,
  getTodayString,
} from "./types";
import { DayOfWeek } from "../use-rest-day-settings";

/**
 * Load the list of completed exercise indexes for today.
 * Returns an array of indexes (sorted ascending).
 */
export async function loadDailyProgress(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(todayKey());
    if (!raw) return [];
    const names: string[] = JSON.parse(raw);
    return EXERCISES.map((e, i) => (names.includes(e.name) ? i : -1)).filter(
      (i) => i >= 0
    );
  } catch {
    return [];
  }
}

/**
 * Persist the list of completed exercise indexes for today.
 */
export async function saveDailyProgress(indexes: number[]): Promise<void> {
  try {
    const names = [...indexes].sort((a, b) => a - b).map((i) => EXERCISES[i].name);
    await AsyncStorage.setItem(todayKey(), JSON.stringify(names));
  } catch {
    // storage failure silently ignored (non-critical)
  }
}

export type StreakData = {
  streak: number;
  lastCompletedDate: string | null;
  coldStreakUsed: boolean;
};

/**
 * Check if a date falls on the specified rest day
 */
function isRestDay(dateString: string, restDay: DayOfWeek | null): boolean {
  if (restDay === null) return false;

  try {
    const date = new Date(dateString + 'T00:00:00.000Z');
    return date.getUTCDay() === restDay;
  } catch {
    return false;
  }
}

/**
 * Check if streak should be broken considering rest days
 * Returns true if there's a gap that should break the streak
 */
function shouldBreakStreak(
  lastCompletedDate: string,
  currentDate: string,
  restDay: DayOfWeek | null,
  isRestDayEnabled: boolean
): boolean {
  if (lastCompletedDate === currentDate) return false;
  if (isYesterday(lastCompletedDate, currentDate)) return false;

  // If rest days are not enabled, break streak for any gap
  if (!isRestDayEnabled || restDay === null) return true;

  // Check if we should account for rest days
  const lastDate = new Date(lastCompletedDate + 'T00:00:00.000Z');
  const todayDate = new Date(currentDate + 'T00:00:00.000Z');
  const dayDiff = Math.floor((todayDate.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000));

  // If more than 2 days gap (accounting for one possible rest day), break streak
  if (dayDiff > 2) return true;

  // If exactly 2 days gap, check if yesterday was a rest day
  if (dayDiff === 2) {
    const yesterday = new Date(todayDate);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayString = yesterday.toISOString().split('T')[0];
    return !isRestDay(yesterdayString, restDay);
  }

  return true;
}

/**
 * Load current streak and last completed date.
 * Resets streak to 0 if a gap (missed day) is detected, accounting for rest days.
 */
export async function loadStreak(
  restDay: DayOfWeek | null = null,
  isRestDayEnabled: boolean = false,
  onStreakBroken?: () => Promise<boolean>
): Promise<StreakData> {
  try {
    const [storedStreak, storedLast] = await Promise.all([
      AsyncStorage.getItem(STREAK_KEY),
      AsyncStorage.getItem(LAST_DONE_KEY),
    ]);
    const today = getTodayString();
    let streak = storedStreak ? Number(storedStreak) : 0;
    const last = storedLast || null;
    let coldStreakUsed = false;

    if (last && shouldBreakStreak(last, today, restDay, isRestDayEnabled)) {
      // Try to restore streak with cold streak point
      if (onStreakBroken) {
        const restored = await onStreakBroken();
        if (restored) {
          coldStreakUsed = true;
          // Keep current streak, don't reset
        } else {
          streak = 0;
        }
      } else {
        streak = 0;
      }
    }

    return { streak, lastCompletedDate: last, coldStreakUsed };
  } catch {
    return { streak: 0, lastCompletedDate: null, coldStreakUsed: false };
  }
}

/**
 * Update streak if today's completion not already recorded.
 * Returns the updated streak data, accounting for rest days.
 */
export async function updateStreakOnCompletion(
  lastCompletedDate: string | null,
  currentStreak: number,
  restDay: DayOfWeek | null = null,
  isRestDayEnabled: boolean = false,
  onWorkoutCompleted?: () => Promise<void>
): Promise<StreakData> {
  const today = getTodayString();
  if (lastCompletedDate === today) {
    return { streak: currentStreak, lastCompletedDate, coldStreakUsed: false };
  }

  let next = 1;
  if (lastCompletedDate) {
    if (isYesterday(lastCompletedDate, today)) {
      // Standard case: worked out yesterday
      next = currentStreak + 1;
    } else if (isRestDayEnabled && restDay !== null) {
      // Check if gap is due to rest day
      const lastDate = new Date(lastCompletedDate + 'T00:00:00.000Z');
      const todayDate = new Date(today + 'T00:00:00.000Z');
      const dayDiff = Math.floor((todayDate.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000));

      if (dayDiff === 2) {
        // Two days gap - check if yesterday was rest day
        const yesterday = new Date(todayDate);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);
        const yesterdayString = yesterday.toISOString().split('T')[0];

        if (isRestDay(yesterdayString, restDay)) {
          next = currentStreak + 1;
        }
      }
    }
  }

  // Record workout for cold streak system
  if (onWorkoutCompleted) {
    await onWorkoutCompleted();
  }

  try {
    await Promise.all([
      AsyncStorage.setItem(STREAK_KEY, String(next)),
      AsyncStorage.setItem(LAST_DONE_KEY, today),
    ]);
  } catch {
    // ignore persistence failure
  }
  return { streak: next, lastCompletedDate: today, coldStreakUsed: false };
}

/**
 * Clear today's progress (used for debug reset).
 */
export async function clearTodayProgress(): Promise<void> {
  try {
    await AsyncStorage.removeItem(todayKey());
  } catch {
    // ignore
  }
}
