/**
 * Hook to manage today's workout sessions
 */

import { useCallback, useEffect, useState } from 'react';
import {
  getTodaySessions,
  getSessionExercises,
  getExerciseById,
  type Session,
  type SessionExercise,
  type Exercise,
} from '@/services/database';
import { WorkoutExercise } from './workout/types';

export interface TodaySession extends Session {
  exercises: WorkoutExercise[];
}

export function useTodaySessions() {
  const [sessions, setSessions] = useState<TodaySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);

  const loadTodaySessions = useCallback(async () => {
    try {
      const todaySessions = await getTodaySessions();
      
      // Load exercises for each session
      const sessionsWithExercises = await Promise.all(
        todaySessions.map(async (session) => {
          const sessionExercises = await getSessionExercises(session.id);
          
          // Convert to WorkoutExercise format
          const exercises = await Promise.all(
            sessionExercises.map(async (se) => {
              const exercise = await getExerciseById(se.exercise_id);
              if (!exercise) return null;
              
              return {
                name: exercise.name,
                mode: exercise.mode as 'repetition' | 'time',
                sets: se.sets,
                timePerSet: se.time_per_set ?? undefined,
                standardRestSeconds: se.rest_seconds,
                longRestSeconds: se.long_rest_seconds,
              } as WorkoutExercise;
            })
          );

          return {
            ...session,
            exercises: exercises.filter((e): e is WorkoutExercise => e !== null),
          };
        })
      );

      setSessions(sessionsWithExercises);
      
      // Auto-select first session if available and no session is currently selected
      setSelectedSessionId(prev => {
        if (sessionsWithExercises.length > 0 && !prev) {
          return sessionsWithExercises[0].id;
        }
        // If the previously selected session no longer exists, select the first one
        if (prev && !sessionsWithExercises.find(s => s.id === prev)) {
          return sessionsWithExercises.length > 0 ? sessionsWithExercises[0].id : null;
        }
        return prev;
      });
    } catch (error) {
      console.error('Failed to load today sessions:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTodaySessions();
  }, [loadTodaySessions]);

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) ?? null;

  return {
    sessions,
    selectedSession,
    selectedSessionId,
    setSelectedSessionId,
    loading,
    refresh: loadTodaySessions,
  };
}
