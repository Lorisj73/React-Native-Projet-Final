/**
 * Repository for program and session management
 */

import { getCurrentDateTimeString, getDatabase } from "./db";

export interface Program {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: number;
  program_id: number | null;
  name: string;
  type: "standard" | "amrap" | "hiit" | "emom";
  scheduled_date: string | null;
  scheduled_time: string | null;
  recurrence: string | null;
  is_template: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionExercise {
  id: number;
  session_id: number;
  exercise_id: number;
  order_index: number;
  sets: number;
  time_per_set: number | null;
  rest_seconds: number;
  long_rest_seconds: number;
}

export interface Exercise {
  id: number;
  name: string;
  description: string | null;
  mode: "repetition" | "time";
  default_sets: number;
  default_time_per_set: number | null;
  default_rest_seconds: number;
  default_long_rest_seconds: number;
  is_custom: boolean;
  created_at: string;
}

/* -------------------- Programs -------------------- */

export async function getAllPrograms(): Promise<Program[]> {
  const db = getDatabase();
  return await db.getAllAsync<Program>(
    "SELECT * FROM programs ORDER BY updated_at DESC",
  );
}

export async function getProgramById(id: number): Promise<Program | null> {
  const db = getDatabase();
  return (
    (await db.getFirstAsync<Program>("SELECT * FROM programs WHERE id = ?", [
      id,
    ])) ?? null
  );
}

export async function createProgram(data: {
  name: string;
  description?: string;
}): Promise<number> {
  const db = getDatabase();
  const now = getCurrentDateTimeString();

  const result = await db.runAsync(
    "INSERT INTO programs (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
    [data.name, data.description ?? null, now, now],
  );

  return result.lastInsertRowId;
}

export async function updateProgram(
  id: number,
  data: {
    name?: string;
    description?: string;
  },
): Promise<void> {
  const db = getDatabase();
  const now = getCurrentDateTimeString();

  const updates: string[] = [];
  const values: any[] = [];

  if (data.name !== undefined) {
    updates.push("name = ?");
    values.push(data.name);
  }

  if (data.description !== undefined) {
    updates.push("description = ?");
    values.push(data.description);
  }

  updates.push("updated_at = ?");
  values.push(now);
  values.push(id);

  await db.runAsync(
    `UPDATE programs SET ${updates.join(", ")} WHERE id = ?`,
    values,
  );
}

export async function deleteProgram(id: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync("DELETE FROM programs WHERE id = ?", [id]);
}

/* -------------------- Sessions -------------------- */

export async function getAllSessions(): Promise<Session[]> {
  const db = getDatabase();
  return await db.getAllAsync<Session>(
    "SELECT * FROM sessions ORDER BY created_at DESC",
  );
}

export async function getSessionsByProgram(
  programId: number,
): Promise<Session[]> {
  const db = getDatabase();
  return await db.getAllAsync<Session>(
    "SELECT * FROM sessions WHERE program_id = ? ORDER BY created_at DESC",
    [programId],
  );
}

export async function getSessionById(id: number): Promise<Session | null> {
  const db = getDatabase();
  return (
    (await db.getFirstAsync<Session>("SELECT * FROM sessions WHERE id = ?", [
      id,
    ])) ?? null
  );
}

export async function getUpcomingSessions(): Promise<Session[]> {
  const db = getDatabase();
  const today = new Date().toISOString().split("T")[0];

  return await db.getAllAsync<Session>(
    `SELECT * FROM sessions 
     WHERE scheduled_date >= ? 
     ORDER BY scheduled_date ASC, scheduled_time ASC`,
    [today],
  );
}

export async function getTodaySessions(): Promise<Session[]> {
  const db = getDatabase();
  const today = new Date().toISOString().split("T")[0];

  return await db.getAllAsync<Session>(
    "SELECT * FROM sessions WHERE scheduled_date = ? ORDER BY scheduled_time ASC",
    [today],
  );
}

export async function createSession(data: {
  program_id?: number;
  name: string;
  type: "standard" | "amrap" | "hiit" | "emom";
  scheduled_date?: string;
  scheduled_time?: string;
  recurrence?: string;
  is_template?: boolean;
}): Promise<number> {
  const db = getDatabase();
  const now = getCurrentDateTimeString();

  const result = await db.runAsync(
    `INSERT INTO sessions 
     (program_id, name, type, scheduled_date, scheduled_time, recurrence, is_template, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.program_id ?? null,
      data.name,
      data.type,
      data.scheduled_date ?? null,
      data.scheduled_time ?? null,
      data.recurrence ?? null,
      data.is_template ? 1 : 0,
      now,
      now,
    ],
  );

  return result.lastInsertRowId;
}

export async function updateSession(
  id: number,
  data: Partial<{
    name: string;
    type: "standard" | "amrap" | "hiit" | "emom";
    scheduled_date: string;
    scheduled_time: string;
    recurrence: string;
  }>,
): Promise<void> {
  const db = getDatabase();
  const now = getCurrentDateTimeString();

  const updates: string[] = [];
  const values: any[] = [];

  if (data.name !== undefined) {
    updates.push("name = ?");
    values.push(data.name);
  }

  if (data.type !== undefined) {
    updates.push("type = ?");
    values.push(data.type);
  }

  if (data.scheduled_date !== undefined) {
    updates.push("scheduled_date = ?");
    values.push(data.scheduled_date);
  }

  if (data.scheduled_time !== undefined) {
    updates.push("scheduled_time = ?");
    values.push(data.scheduled_time);
  }

  if (data.recurrence !== undefined) {
    updates.push("recurrence = ?");
    values.push(data.recurrence);
  }

  updates.push("updated_at = ?");
  values.push(now);
  values.push(id);

  await db.runAsync(
    `UPDATE sessions SET ${updates.join(", ")} WHERE id = ?`,
    values,
  );
}

export async function deleteSession(id: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync("DELETE FROM sessions WHERE id = ?", [id]);
}

/* -------------------- Session Exercises -------------------- */

export async function getSessionExercises(
  sessionId: number,
): Promise<SessionExercise[]> {
  const db = getDatabase();
  return await db.getAllAsync<SessionExercise>(
    "SELECT * FROM session_exercises WHERE session_id = ? ORDER BY order_index ASC",
    [sessionId],
  );
}

export async function addExerciseToSession(data: {
  session_id: number;
  exercise_id: number;
  order_index: number;
  sets: number;
  time_per_set?: number;
  rest_seconds: number;
  long_rest_seconds: number;
  exercise_type?: string;
  exercise_config?: string;
}): Promise<number> {
  const db = getDatabase();

  const result = await db.runAsync(
    `INSERT INTO session_exercises 
     (session_id, exercise_id, order_index, sets, time_per_set, rest_seconds, long_rest_seconds, exercise_type, exercise_config)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.session_id,
      data.exercise_id,
      data.order_index,
      data.sets,
      data.time_per_set ?? null,
      data.rest_seconds,
      data.long_rest_seconds,
      data.exercise_type ?? "standard",
      data.exercise_config ?? null,
    ],
  );

  return result.lastInsertRowId;
}

export async function removeExerciseFromSession(id: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync("DELETE FROM session_exercises WHERE id = ?", [id]);
}

export async function deleteSessionExercises(sessionId: number): Promise<void> {
  const db = getDatabase();
  await db.runAsync("DELETE FROM session_exercises WHERE session_id = ?", [
    sessionId,
  ]);
}

export async function updateSessionExerciseOrder(
  id: number,
  newOrder: number,
): Promise<void> {
  const db = getDatabase();
  await db.runAsync(
    "UPDATE session_exercises SET order_index = ? WHERE id = ?",
    [newOrder, id],
  );
}

/* -------------------- Exercises -------------------- */

export async function getAllExercises(): Promise<Exercise[]> {
  const db = getDatabase();
  return await db.getAllAsync<Exercise>(
    "SELECT * FROM exercises ORDER BY is_custom ASC, name ASC",
  );
}

export async function getExerciseById(id: number): Promise<Exercise | null> {
  const db = getDatabase();
  return (
    (await db.getFirstAsync<Exercise>("SELECT * FROM exercises WHERE id = ?", [
      id,
    ])) ?? null
  );
}

export async function createCustomExercise(data: {
  name: string;
  description?: string;
  mode: "repetition" | "time";
  default_sets?: number;
  default_time_per_set?: number;
  default_rest_seconds?: number;
  default_long_rest_seconds?: number;
}): Promise<number> {
  const db = getDatabase();
  const now = getCurrentDateTimeString();

  const result = await db.runAsync(
    `INSERT INTO exercises 
     (name, description, mode, default_sets, default_time_per_set, default_rest_seconds, default_long_rest_seconds, is_custom, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      data.name,
      data.description ?? null,
      data.mode,
      data.default_sets ?? 3,
      data.default_time_per_set ?? null,
      data.default_rest_seconds ?? 90,
      data.default_long_rest_seconds ?? 180,
      now,
    ],
  );

  return result.lastInsertRowId;
}

export async function deleteExercise(id: number): Promise<void> {
  const db = getDatabase();
  // Only allow deleting custom exercises
  await db.runAsync("DELETE FROM exercises WHERE id = ? AND is_custom = 1", [
    id,
  ]);
}
