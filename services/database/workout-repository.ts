/**
 * Repository for workout persistence (replaces AsyncStorage-based persistence.ts)
 * Handles daily progress, streak, comments using SQLite
 */

import { getDatabase, getCurrentDateString, getCurrentDateTimeString } from './db';
import type { DayOfWeek } from '@/hooks/use-rest-day-settings';

/**
 * Load completed exercise indexes for a given date
 */
export async function loadDailyProgress(date?: string): Promise<number[]> {
  const db = getDatabase();
  const dateStr = date || getCurrentDateString();

  const result = await db.getFirstAsync<{ completed_exercise_indexes: string }>(
    'SELECT completed_exercise_indexes FROM daily_progress WHERE date = ?',
    [dateStr]
  );

  if (!result) {
    return [];
  }

  try {
    return JSON.parse(result.completed_exercise_indexes);
  } catch {
    return [];
  }
}

/**
 * Save completed exercise indexes for a given date
 */
export async function saveDailyProgress(indexes: number[], date?: string): Promise<void> {
  const db = getDatabase();
  const dateStr = date || getCurrentDateString();
  const indexesJson = JSON.stringify(indexes);

  await db.runAsync(
    `INSERT OR REPLACE INTO daily_progress (date, completed_exercise_indexes, created_at)
     VALUES (?, ?, ?)`,
    [dateStr, indexesJson, getCurrentDateTimeString()]
  );
}

/**
 * Clear today's progress
 */
export async function clearTodayProgress(): Promise<void> {
  const db = getDatabase();
  const dateStr = getCurrentDateString();

  await db.runAsync('DELETE FROM daily_progress WHERE date = ?', [dateStr]);
}

/**
 * Check if a date is a configured rest day
 */
function isRestDay(dateString: string, restDay: DayOfWeek | null): boolean {
  if (restDay === null) return false;

  const date = new Date(dateString + 'T00:00:00.000Z');
  return date.getUTCDay() === restDay;
}

/**
 * Load streak data
 */
export async function loadStreak(
  restDay: DayOfWeek | null,
  restDayEnabled: boolean,
  onStreakBroken?: () => Promise<boolean>
): Promise<{ streak: number; lastCompletedDate: string | null }> {
  const db = getDatabase();

  const result = await db.getFirstAsync<{
    current_streak: number;
    last_completed_date: string | null;
  }>('SELECT current_streak, last_completed_date FROM streak_data WHERE id = 1');

  let streak = result?.current_streak ?? 0;
  const last = result?.last_completed_date ?? null;

  if (last) {
    const today = getCurrentDateString();
    const daysSince = daysBetween(last, today);

    // Check if streak is broken
    const isStreakBroken = restDayEnabled
      ? daysSince > 2 || (daysSince === 2 && isRestDay(getYesterdayString(), restDay))
      : daysSince > 1;

    if (isStreakBroken && onStreakBroken) {
      const restored = await onStreakBroken();
      if (restored) {
        // Keep streak
        return { streak, lastCompletedDate: last };
      }
      // Streak broken
      streak = 0;
    }
  }

  return { streak, lastCompletedDate: last };
}

/**
 * Update streak on workout completion
 */
export async function updateStreakOnCompletion(
  lastCompletedDate: string | null,
  currentStreak: number,
  restDay: DayOfWeek | null,
  restDayEnabled: boolean,
  onWorkoutRecorded?: () => Promise<void>
): Promise<{ streak: number; lastCompletedDate: string }> {
  const db = getDatabase();
  const today = getCurrentDateString();

  let newStreak = currentStreak;

  if (lastCompletedDate === today) {
    // Already done today
    return { streak: currentStreak, lastCompletedDate: today };
  }

  if (!lastCompletedDate) {
    // First workout ever
    newStreak = 1;
  } else {
    const daysSince = daysBetween(lastCompletedDate, today);

    if (restDayEnabled) {
      // Check if yesterday was rest day
      const yesterdayString = getYesterdayString();
      const yesterdayWasRestDay = isRestDay(yesterdayString, restDay);

      if (daysSince === 1 || (daysSince === 2 && yesterdayWasRestDay)) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }
    } else {
      if (daysSince === 1) {
        newStreak += 1;
      } else {
        newStreak = 1;
      }
    }
  }

  // Save to database
  await db.runAsync(
    `UPDATE streak_data 
     SET current_streak = ?, last_completed_date = ?, updated_at = ?
     WHERE id = 1`,
    [newStreak, today, getCurrentDateTimeString()]
  );

  // Record cold streak point
  if (onWorkoutRecorded) {
    await onWorkoutRecorded();
  }

  return { streak: newStreak, lastCompletedDate: today };
}

/**
 * Reset streak to 0
 */
export async function resetStreak(): Promise<void> {
  const db = getDatabase();

  await db.runAsync(
    `UPDATE streak_data 
     SET current_streak = 0, last_completed_date = NULL, updated_at = ?
     WHERE id = 1`,
    [getCurrentDateTimeString()]
  );
}

/**
 * Load comments for a date
 */
export interface WorkoutComments {
  globalComment: string;
  exerciseComments: Record<string, string>;
}

export async function loadCommentsForDate(date?: string): Promise<WorkoutComments> {
  const db = getDatabase();
  const dateStr = date || getCurrentDateString();

  // Find workout history for this date
  const workout = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM workout_history WHERE completed_date = ? ORDER BY id DESC LIMIT 1',
    [dateStr]
  );

  if (!workout) {
    return { globalComment: '', exerciseComments: {} };
  }

  return await loadCommentsForWorkout(workout.id);
}

/**
 * Load comments for a specific workout history ID
 */
export async function loadCommentsForWorkout(workoutHistoryId: number): Promise<WorkoutComments> {
  const db = getDatabase();

  // Load all comments for this workout
  const comments = await db.getAllAsync<{
    exercise_id: number | null;
    comment_text: string;
  }>(
    'SELECT exercise_id, comment_text FROM comments WHERE workout_history_id = ?',
    [workoutHistoryId]
  );

  const globalComment = comments.find((c) => c.exercise_id === null)?.comment_text ?? '';
  const exerciseComments: Record<string, string> = {};

  for (const comment of comments) {
    if (comment.exercise_id !== null) {
      exerciseComments[String(comment.exercise_id)] = comment.comment_text;
    }
  }

  return { globalComment, exerciseComments };
}

/**
 * Save comments for a date (requires workout_history_id)
 */
export async function saveCommentsForDate(
  workoutHistoryId: number,
  comments: WorkoutComments
): Promise<void> {
  const db = getDatabase();

  // Delete existing comments for this workout
  await db.runAsync('DELETE FROM comments WHERE workout_history_id = ?', [workoutHistoryId]);

  // Save global comment
  if (comments.globalComment.trim()) {
    await db.runAsync(
      `INSERT INTO comments (workout_history_id, exercise_id, comment_text, created_at)
       VALUES (?, NULL, ?, ?)`,
      [workoutHistoryId, comments.globalComment.trim(), getCurrentDateTimeString()]
    );
  }

  // Save exercise comments
  for (const [exerciseIdStr, text] of Object.entries(comments.exerciseComments)) {
    if (text.trim()) {
      await db.runAsync(
        `INSERT INTO comments (workout_history_id, exercise_id, comment_text, created_at)
         VALUES (?, ?, ?, ?)`,
        [workoutHistoryId, Number.parseInt(exerciseIdStr), text.trim(), getCurrentDateTimeString()]
      );
    }
  }
}

/**
 * Save workout history record
 */
export async function saveWorkoutHistory(data: {
  sessionId: number | null;
  completedDate: string;
  startTime: string;
  endTime: string;
  totalDurationSeconds: number;
  activeDurationSeconds: number;
  totalSetsCompleted: number;
}): Promise<number> {
  const db = getDatabase();

  const result = await db.runAsync(
    `INSERT INTO workout_history 
     (session_id, completed_date, start_time, end_time, total_duration_seconds, active_duration_seconds, total_sets_completed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.sessionId,
      data.completedDate,
      data.startTime,
      data.endTime,
      data.totalDurationSeconds,
      data.activeDurationSeconds,
      data.totalSetsCompleted,
    ]
  );

  return result.lastInsertRowId;
}

/**
 * Save individual workout sets for a completed workout
 */
export async function saveWorkoutSet(data: {
  workoutHistoryId: number;
  exerciseId: number;
  setNumber: number;
  durationSeconds?: number;
  reps?: number;
  completedAt: string;
}): Promise<number> {
  const db = getDatabase();

  const result = await db.runAsync(
    `INSERT INTO workout_sets 
     (workout_history_id, exercise_id, set_number, duration_seconds, reps, completed_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.workoutHistoryId,
      data.exerciseId,
      data.setNumber,
      data.durationSeconds ?? null,
      data.reps ?? null,
      data.completedAt,
    ]
  );

  return result.lastInsertRowId;
}

/**
 * Update workout history with final statistics
 */
export async function updateWorkoutHistory(
  historyId: number,
  data: {
    endTime: string;
    totalDurationSeconds: number;
    activeDurationSeconds: number;
    totalSetsCompleted: number;
  }
): Promise<void> {
  const db = getDatabase();

  await db.runAsync(
    `UPDATE workout_history 
     SET end_time = ?, 
         total_duration_seconds = ?, 
         active_duration_seconds = ?,
         total_sets_completed = ?
     WHERE id = ?`,
    [
      data.endTime,
      data.totalDurationSeconds,
      data.activeDurationSeconds,
      data.totalSetsCompleted,
      historyId,
    ]
  );
}

/**
 * Helper: Calculate days between two date strings
 */
function daysBetween(date1: string, date2: string): number {
  const [y1, m1, d1] = date1.split('-').map(Number);
  const [y2, m2, d2] = date2.split('-').map(Number);
  const d1Date = new Date(y1, m1 - 1, d1);
  const d2Date = new Date(y2, m2 - 1, d2);
  const diff = d2Date.getTime() - d1Date.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

/**
 * Helper: Get yesterday's date string
 */
function getYesterdayString(): string {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return yesterday.toISOString().split('T')[0];
}

/* -------------------- Workout History Retrieval -------------------- */

export interface WorkoutHistory {
  id: number;
  session_id: number | null;
  completed_date: string;
  start_time: string;
  end_time: string;
  total_duration_seconds: number;
  active_duration_seconds: number;
  total_sets_completed: number;
}

export interface WorkoutHistoryDetail extends WorkoutHistory {
  session_name?: string;
  exercises: {
    exercise_id: number;
    exercise_name: string;
    sets_completed: number;
  }[];
}

/**
 * Get all workout history, ordered by date descending
 */
export async function getAllWorkoutHistory(limit?: number): Promise<WorkoutHistory[]> {
  const db = getDatabase();
  const query = limit
    ? `SELECT * FROM workout_history ORDER BY completed_date DESC, start_time DESC LIMIT ${limit}`
    : 'SELECT * FROM workout_history ORDER BY completed_date DESC, start_time DESC';
  
  return await db.getAllAsync<WorkoutHistory>(query);
}

/**
 * Get workout history for a specific date range
 */
export async function getWorkoutHistoryByDateRange(
  startDate: string,
  endDate: string
): Promise<WorkoutHistory[]> {
  const db = getDatabase();
  return await db.getAllAsync<WorkoutHistory>(
    `SELECT * FROM workout_history 
     WHERE completed_date BETWEEN ? AND ? 
     ORDER BY completed_date DESC, start_time DESC`,
    [startDate, endDate]
  );
}

/**
 * Get detailed workout history with exercises
 */
export async function getWorkoutHistoryDetail(historyId: number): Promise<WorkoutHistoryDetail | null> {
  const db = getDatabase();
  
  const history = await db.getFirstAsync<WorkoutHistory>(
    'SELECT * FROM workout_history WHERE id = ?',
    [historyId]
  );
  
  if (!history) return null;
  
  // Get session name if exists
  let sessionName: string | undefined;
  if (history.session_id) {
    const session = await db.getFirstAsync<{ name: string }>(
      'SELECT name FROM sessions WHERE id = ?',
      [history.session_id]
    );
    sessionName = session?.name;
  }
  
  // Get exercises completed in this workout
  const exerciseSets = await db.getAllAsync<{
    exercise_id: number;
    exercise_name: string;
    set_count: number;
  }>(
    `SELECT 
       ws.exercise_id,
       e.name as exercise_name,
       COUNT(*) as set_count
     FROM workout_sets ws
     JOIN exercises e ON ws.exercise_id = e.id
     WHERE ws.workout_history_id = ?
     GROUP BY ws.exercise_id, e.name
     ORDER BY MIN(ws.set_number)`,
    [historyId]
  );
  
  return {
    ...history,
    session_name: sessionName,
    exercises: exerciseSets.map(ex => ({
      exercise_id: ex.exercise_id,
      exercise_name: ex.exercise_name,
      sets_completed: ex.set_count,
    })),
  };
}

/**
 * Get workout statistics (total workouts, total duration, etc.)
 */
export async function getWorkoutStats(): Promise<{
  totalWorkouts: number;
  totalDuration: number;
  totalActiveDuration: number;
  totalSets: number;
  averageDuration: number;
  currentStreak: number;
  longestStreak: number;
}> {
  const db = getDatabase();
  
  const stats = await db.getFirstAsync<{
    total_workouts: number;
    total_duration: number;
    total_active_duration: number;
    total_sets: number;
  }>(
    `SELECT 
       COUNT(*) as total_workouts,
       SUM(total_duration_seconds) as total_duration,
       SUM(active_duration_seconds) as total_active_duration,
       SUM(total_sets_completed) as total_sets
     FROM workout_history`
  );
  
  const totalWorkouts = stats?.total_workouts || 0;
  const totalDuration = stats?.total_duration || 0;
  const totalActiveDuration = stats?.total_active_duration || 0;
  const totalSets = stats?.total_sets || 0;
  const averageDuration = totalWorkouts > 0 ? Math.floor(totalDuration / totalWorkouts) : 0;
  
  // Calculate current streak
  const allDates = await db.getAllAsync<{ completed_date: string }>(
    'SELECT DISTINCT completed_date FROM workout_history ORDER BY completed_date DESC'
  );
  
  let currentStreak = 0;
  let longestStreak = 0;
  let tempStreak = 0;
  let expectedDate = new Date().toISOString().split('T')[0];
  
  for (const { completed_date } of allDates) {
    if (completed_date === expectedDate || 
        (currentStreak === 0 && completed_date === getYesterdayString())) {
      currentStreak++;
      tempStreak++;
      longestStreak = Math.max(longestStreak, tempStreak);
      
      // Move to previous day
      const date = new Date(completed_date);
      date.setDate(date.getDate() - 1);
      expectedDate = date.toISOString().split('T')[0];
    } else {
      // Streak broken for current, but continue checking for longest
      currentStreak = 0;
      tempStreak = 1;
      const date = new Date(completed_date);
      date.setDate(date.getDate() - 1);
      expectedDate = date.toISOString().split('T')[0];
    }
  }
  
  return {
    totalWorkouts,
    totalDuration,
    totalActiveDuration,
    totalSets,
    averageDuration,
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}
