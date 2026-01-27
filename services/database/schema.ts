/**
 * SQLite Database Schema
 *
 * Tables:
 * - programs: Workout programs (collections of sessions)
 * - sessions: Scheduled workout sessions
 * - exercises: Exercise definitions
 * - session_exercises: Link between sessions and exercises
 * - workout_history: Completed workout records
 * - workout_sets: Individual sets completed
 * - comments: Workout comments (global and per-exercise)
 * - streak_data: Streak tracking
 */

export const SCHEMA_VERSION = 2;

export const CREATE_PROGRAMS_TABLE = `
  CREATE TABLE IF NOT EXISTS programs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

export const CREATE_SESSIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id INTEGER,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('standard', 'amrap', 'hiit', 'emom')),
    scheduled_date TEXT,
    scheduled_time TEXT,
    recurrence TEXT,
    is_template INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
  );
`;

export const CREATE_EXERCISES_TABLE = `
  CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    mode TEXT NOT NULL CHECK(mode IN ('repetition', 'time')),
    default_sets INTEGER DEFAULT 3,
    default_time_per_set INTEGER,
    default_rest_seconds INTEGER DEFAULT 90,
    default_long_rest_seconds INTEGER DEFAULT 180,
    is_custom INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );
`;

export const CREATE_SESSION_EXERCISES_TABLE = `
  CREATE TABLE IF NOT EXISTS session_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    order_index INTEGER NOT NULL,
    sets INTEGER NOT NULL,
    time_per_set INTEGER,
    rest_seconds INTEGER NOT NULL,
    long_rest_seconds INTEGER NOT NULL,
    exercise_type TEXT NOT NULL DEFAULT 'standard' CHECK(exercise_type IN ('standard', 'amrap', 'hiit', 'emom')),
    exercise_config TEXT,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id)
  );
`;

export const CREATE_WORKOUT_HISTORY_TABLE = `
  CREATE TABLE IF NOT EXISTS workout_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER,
    completed_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    total_duration_seconds INTEGER NOT NULL,
    active_duration_seconds INTEGER NOT NULL,
    total_sets_completed INTEGER NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL
  );
`;

export const CREATE_WORKOUT_SETS_TABLE = `
  CREATE TABLE IF NOT EXISTS workout_sets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_history_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    set_number INTEGER NOT NULL,
    duration_seconds INTEGER,
    reps INTEGER,
    completed_at TEXT NOT NULL,
    FOREIGN KEY (workout_history_id) REFERENCES workout_history(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id)
  );
`;

export const CREATE_COMMENTS_TABLE = `
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workout_history_id INTEGER NOT NULL,
    exercise_id INTEGER,
    comment_text TEXT NOT NULL,
    is_voice INTEGER DEFAULT 0,
    voice_file_path TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (workout_history_id) REFERENCES workout_history(id) ON DELETE CASCADE,
    FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
  );
`;

export const CREATE_STREAK_DATA_TABLE = `
  CREATE TABLE IF NOT EXISTS streak_data (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    current_streak INTEGER DEFAULT 0,
    last_completed_date TEXT,
    cold_streak_points INTEGER DEFAULT 0,
    cold_streak_consecutive_days INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL
  );
`;

export const CREATE_DAILY_PROGRESS_TABLE = `
  CREATE TABLE IF NOT EXISTS daily_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    completed_exercise_indexes TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`;

// Indexes for performance
export const CREATE_INDEXES = [
  `CREATE INDEX IF NOT EXISTS idx_sessions_program ON sessions(program_id);`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_scheduled ON sessions(scheduled_date);`,
  `CREATE INDEX IF NOT EXISTS idx_session_exercises_session ON session_exercises(session_id);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_history_date ON workout_history(completed_date);`,
  `CREATE INDEX IF NOT EXISTS idx_workout_sets_history ON workout_sets(workout_history_id);`,
  `CREATE INDEX IF NOT EXISTS idx_comments_workout ON comments(workout_history_id);`,
  `CREATE INDEX IF NOT EXISTS idx_daily_progress_date ON daily_progress(date);`,
];

// Seed default exercises
export const SEED_DEFAULT_EXERCISES = `
  INSERT OR IGNORE INTO exercises (name, description, mode, default_sets, default_rest_seconds, default_long_rest_seconds, is_custom, created_at)
  VALUES 
    ('Tractions (barre)', 'Pull-ups on bar', 'repetition', 3, 90, 180, 0, datetime('now')),
    ('Pompes classiques', 'Classic push-ups', 'repetition', 3, 90, 180, 0, datetime('now')),
    ('Roue abdominale (Ab wheel rollouts)', 'Ab wheel rollouts', 'repetition', 3, 90, 180, 0, datetime('now')),
    ('Relevés de genoux suspendu (à la barre)', 'Hanging knee raises', 'repetition', 3, 90, 180, 0, datetime('now'));
`;

// Initialize streak data
export const INIT_STREAK_DATA = `
  INSERT OR IGNORE INTO streak_data (id, current_streak, cold_streak_points, cold_streak_consecutive_days, updated_at)
  VALUES (1, 0, 0, 0, datetime('now'));
`;

export const ALL_TABLES = [
  CREATE_PROGRAMS_TABLE,
  CREATE_SESSIONS_TABLE,
  CREATE_EXERCISES_TABLE,
  CREATE_SESSION_EXERCISES_TABLE,
  CREATE_WORKOUT_HISTORY_TABLE,
  CREATE_WORKOUT_SETS_TABLE,
  CREATE_COMMENTS_TABLE,
  CREATE_STREAK_DATA_TABLE,
  CREATE_DAILY_PROGRESS_TABLE,
];
