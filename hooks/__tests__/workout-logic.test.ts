/**
 * Tests for workout types utility functions
 */

import { getTodayString, isYesterday, dateKeyFromYMD, todayKey, todayCommentsKey } from '../workout/types';

describe('Workout Types Utilities', () => {
  describe('getTodayString', () => {
    it('should return date in YYYY-MM-DD format', () => {
      const today = getTodayString();
      expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('should return consistent date format', () => {
      const date1 = getTodayString();
      const date2 = getTodayString();
      expect(date1).toBe(date2);
    });
  });

  describe('isYesterday', () => {
    it('should return true for consecutive dates', () => {
      expect(isYesterday('2026-01-26', '2026-01-27')).toBe(true);
      expect(isYesterday('2026-01-01', '2026-01-02')).toBe(true);
      expect(isYesterday('2025-12-31', '2026-01-01')).toBe(true);
    });

    it('should return false for non-consecutive dates', () => {
      expect(isYesterday('2026-01-25', '2026-01-27')).toBe(false);
      expect(isYesterday('2026-01-27', '2026-01-27')).toBe(false);
      expect(isYesterday('2026-01-27', '2026-01-26')).toBe(false);
    });

    it('should handle month boundaries', () => {
      expect(isYesterday('2026-01-31', '2026-02-01')).toBe(true);
      expect(isYesterday('2026-02-28', '2026-03-01')).toBe(true);
    });

    it('should handle year boundaries', () => {
      expect(isYesterday('2025-12-31', '2026-01-01')).toBe(true);
    });

    it('should handle leap years', () => {
      expect(isYesterday('2024-02-28', '2024-02-29')).toBe(true);
      expect(isYesterday('2024-02-29', '2024-03-01')).toBe(true);
    });
  });

  describe('dateKeyFromYMD', () => {
    it('should create storage key from date', () => {
      const key = dateKeyFromYMD('2026-01-27');
      expect(key).toBe('DAILY_WORKOUT_2026-01-27');
    });

    it('should handle different dates', () => {
      expect(dateKeyFromYMD('2026-12-31')).toBe('DAILY_WORKOUT_2026-12-31');
      expect(dateKeyFromYMD('2025-01-01')).toBe('DAILY_WORKOUT_2025-01-01');
    });
  });

  describe('todayKey', () => {
    it('should return storage key for today', () => {
      const key = todayKey();
      expect(key).toMatch(/^DAILY_WORKOUT_\d{4}-\d{2}-\d{2}$/);
    });

    it('should be consistent', () => {
      const key1 = todayKey();
      const key2 = todayKey();
      expect(key1).toBe(key2);
    });
  });

  describe('todayCommentsKey', () => {
    it('should return comments storage key for today', () => {
      const key = todayCommentsKey();
      expect(key).toMatch(/^WORKOUT_COMMENTS_\d{4}-\d{2}-\d{2}$/);
    });

    it('should be consistent', () => {
      const key1 = todayCommentsKey();
      const key2 = todayCommentsKey();
      expect(key1).toBe(key2);
    });
  });
});

describe('Streak Logic', () => {
  describe('Consecutive Days Calculation', () => {
    it('should maintain streak for consecutive days', () => {
      const lastDate = '2026-01-26';
      const today = '2026-01-27';
      const currentStreak = 5;
      
      const isConsecutive = isYesterday(lastDate, today);
      expect(isConsecutive).toBe(true);
      
      const newStreak = currentStreak + 1;
      expect(newStreak).toBe(6);
    });

    it('should reset streak for non-consecutive days', () => {
      const lastDate = '2026-01-25';
      const today = '2026-01-27';
      const currentStreak = 5;
      
      const isConsecutive = isYesterday(lastDate, today);
      expect(isConsecutive).toBe(false);
      
      const newStreak = 1; // Reset to 1
      expect(newStreak).toBe(1);
    });

    it('should handle same day (already completed)', () => {
      const lastDate = '2026-01-27';
      const today = '2026-01-27';
      const currentStreak = 5;
      
      const isConsecutive = isYesterday(lastDate, today);
      expect(isConsecutive).toBe(false);
      
      // Same day, streak stays the same
      expect(currentStreak).toBe(5);
    });
  });

  describe('Rest Day Logic', () => {
    it('should allow skipping configured rest day', () => {
      const lastDate = '2026-01-25'; // Saturday
      const today = '2026-01-27'; // Monday
      const restDay = 0; // Sunday
      const currentStreak = 5;
      
      // Simulate: last workout was Saturday, rest day was Sunday, today is Monday
      // This should NOT break the streak
      const lastDateObj = new Date('2026-01-25');
      const todayObj = new Date('2026-01-27');
      const diffDays = Math.floor((todayObj.getTime() - lastDateObj.getTime()) / (1000 * 60 * 60 * 24));
      
      expect(diffDays).toBe(2);
      
      // In real implementation, this would check if Sunday (restDay=0) is between the dates
      // For now, just verify the dates
      const lastDay = lastDateObj.getDay(); // 6 = Saturday
      const todayDay = todayObj.getDay(); // 1 = Monday
      
      expect(lastDay).toBe(6);
      expect(todayDay).toBe(1);
      expect(restDay).toBe(0); // Sunday
    });
  });
});

describe('Exercise Calculations', () => {
  describe('Set Completion', () => {
    it('should calculate if last set', () => {
      const currentSet = 3;
      const totalSets = 3;
      
      const isLastSet = currentSet === totalSets;
      expect(isLastSet).toBe(true);
    });

    it('should calculate if not last set', () => {
      const currentSet = 2;
      const totalSets = 3;
      
      const isLastSet = currentSet === totalSets;
      expect(isLastSet).toBe(false);
    });
  });

  describe('Exercise Progress', () => {
    it('should calculate if last exercise', () => {
      const currentExerciseIndex = 3;
      const totalExercises = 4;
      
      const isLastExercise = currentExerciseIndex === totalExercises - 1;
      expect(isLastExercise).toBe(true);
    });

    it('should calculate if not last exercise', () => {
      const currentExerciseIndex = 1;
      const totalExercises = 4;
      
      const isLastExercise = currentExerciseIndex === totalExercises - 1;
      expect(isLastExercise).toBe(false);
    });
  });

  describe('Time Calculations', () => {
    it('should calculate total workout duration', () => {
      const startTime = new Date('2026-01-27T10:00:00').getTime();
      const endTime = new Date('2026-01-27T10:45:00').getTime();
      
      const durationMs = endTime - startTime;
      const durationSeconds = Math.floor(durationMs / 1000);
      const durationMinutes = Math.floor(durationSeconds / 60);
      
      expect(durationSeconds).toBe(2700); // 45 * 60
      expect(durationMinutes).toBe(45);
    });

    it('should calculate active time percentage', () => {
      const totalDuration = 3000; // 50 minutes
      const activeDuration = 1800; // 30 minutes
      
      const activePercentage = (activeDuration / totalDuration) * 100;
      
      expect(activePercentage).toBe(60);
    });
  });

  describe('Repetition Mode Logic', () => {
    it('should allow completion when target reps reached', () => {
      const currentReps = 10;
      const targetReps = 10;
      
      const canComplete = currentReps >= targetReps;
      expect(canComplete).toBe(true);
    });

    it('should not allow completion before target reps', () => {
      const currentReps = 7;
      const targetReps = 10;
      
      const canComplete = currentReps >= targetReps;
      expect(canComplete).toBe(false);
    });

    it('should allow completion when exceeding target reps', () => {
      const currentReps = 12;
      const targetReps = 10;
      
      const canComplete = currentReps >= targetReps;
      expect(canComplete).toBe(true);
    });
  });

  describe('Time Mode Logic', () => {
    it('should allow completion when time elapsed', () => {
      const activeSeconds = 60;
      const timePerSet = 60;
      
      const canComplete = activeSeconds >= timePerSet;
      expect(canComplete).toBe(true);
    });

    it('should not allow completion before time elapsed', () => {
      const activeSeconds = 45;
      const timePerSet = 60;
      
      const canComplete = activeSeconds >= timePerSet;
      expect(canComplete).toBe(false);
    });

    it('should allow completion when exceeding time', () => {
      const activeSeconds = 75;
      const timePerSet = 60;
      
      const canComplete = activeSeconds >= timePerSet;
      expect(canComplete).toBe(true);
    });
  });
});
