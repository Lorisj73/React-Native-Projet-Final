/**
 * DEPRECATED: This file is now a compatibility layer.
 * All persistence is now handled by SQLite in services/database/
 * This file re-exports the new functions for backward compatibility.
 */

export {
    clearTodayProgress, loadCommentsForDate, loadDailyProgress, loadStreak, resetStreak, saveCommentsForDate, saveDailyProgress, saveWorkoutHistory, saveWorkoutSet, updateStreakOnCompletion, updateWorkoutHistory, type WorkoutComments
} from '@/services/database/workout-repository';

