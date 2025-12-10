/**
 * DEPRECATED: This file is now a compatibility layer.
 * All persistence is now handled by SQLite in services/database/
 * This file re-exports the new functions for backward compatibility.
 */

export {
  loadDailyProgress,
  saveDailyProgress,
  clearTodayProgress,
  loadStreak,
  updateStreakOnCompletion,
  resetStreak,
  loadCommentsForDate,
  saveCommentsForDate,
  saveWorkoutHistory,
  updateWorkoutHistory,
  saveWorkoutSet,
  type WorkoutComments,
} from '@/services/database/workout-repository';
