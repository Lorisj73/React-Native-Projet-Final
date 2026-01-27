/**
 * Cold Streak Repository
 * Handles cold streak points and restoration logic
 */

import { getCurrentDateTimeString, getDatabase } from './db';

export interface ColdStreakData {
  points: number;
  consecutiveDays: number;
}

/**
 * Load cold streak data
 */
export async function loadColdStreakData(): Promise<ColdStreakData> {
  const db = getDatabase();

  const result = await db.getFirstAsync<{
    cold_streak_points: number;
    cold_streak_consecutive_days: number;
  }>('SELECT cold_streak_points, cold_streak_consecutive_days FROM streak_data WHERE id = 1');

  return {
    points: result?.cold_streak_points ?? 0,
    consecutiveDays: result?.cold_streak_consecutive_days ?? 0,
  };
}

/**
 * Save cold streak data
 */
export async function saveColdStreakData(data: ColdStreakData): Promise<void> {
  const db = getDatabase();

  await db.runAsync(
    `UPDATE streak_data 
     SET cold_streak_points = ?, cold_streak_consecutive_days = ?, updated_at = ?
     WHERE id = 1`,
    [data.points, data.consecutiveDays, getCurrentDateTimeString()]
  );
}

/**
 * Reset cold streak data
 */
export async function resetColdStreakData(): Promise<void> {
  await saveColdStreakData({ points: 0, consecutiveDays: 0 });
}
