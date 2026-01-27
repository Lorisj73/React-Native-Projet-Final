/**
 * SQLite Database Service
 * Singleton pattern for database access
 */

import * as SQLite from "expo-sqlite";
import {
    ALL_TABLES,
    CREATE_INDEXES,
    INIT_STREAK_DATA,
    SCHEMA_VERSION,
    SEED_DEFAULT_EXERCISES,
} from "./schema";

let db: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Run database migrations
 */
async function runMigrations(database: SQLite.SQLiteDatabase): Promise<void> {
  // Get current schema version
  const result = await database.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const currentVersion = result?.user_version ?? 0;

  console.log(
    `Current schema version: ${currentVersion}, Target: ${SCHEMA_VERSION}`,
  );

  if (currentVersion < SCHEMA_VERSION) {
    // Run migrations in sequence
    if (currentVersion < 2) {
      console.log("Running migration to version 2...");
      
      // Check if columns already exist
      const tableInfo = await database.getAllAsync<{ name: string }>(
        "PRAGMA table_info(session_exercises)"
      );
      const columnNames = tableInfo.map(col => col.name);
      
      // Add exercise_type column if it doesn't exist
      if (!columnNames.includes('exercise_type')) {
        await database.execAsync(`
          ALTER TABLE session_exercises ADD COLUMN exercise_type TEXT NOT NULL DEFAULT 'standard' CHECK(exercise_type IN ('standard', 'amrap', 'hiit', 'emom'));
        `);
        console.log("✅ Added exercise_type column");
      }
      
      // Add exercise_config column if it doesn't exist
      if (!columnNames.includes('exercise_config')) {
        await database.execAsync(`
          ALTER TABLE session_exercises ADD COLUMN exercise_config TEXT;
        `);
        console.log("✅ Added exercise_config column");
      }
    }

    // Update schema version
    await database.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    console.log(`✅ Migrated to schema version ${SCHEMA_VERSION}`);
  }
}

/**
 * Initialize database and create tables
 */
export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  // If already initialized, return it
  if (db) {
    return db;
  }

  // If initialization is in progress, wait for it
  if (initPromise) {
    return initPromise;
  }

  // Start initialization
  initPromise = (async () => {
    let retries = 3;
    let lastError: Error | null = null;

    while (retries > 0) {
      try {
        const database = await SQLite.openDatabaseAsync("workout.db");

        // Enable foreign keys and WAL mode for better concurrency
        await database.execAsync(`
          PRAGMA foreign_keys = ON;
          PRAGMA journal_mode = WAL;
          PRAGMA busy_timeout = 5000;
        `);

        // Create all tables in a single transaction to avoid locks
        const allSQL = [
          ...ALL_TABLES,
          ...CREATE_INDEXES,
          SEED_DEFAULT_EXERCISES,
          INIT_STREAK_DATA,
        ].join("\n");

        await database.execAsync(allSQL);

        // Run migrations
        await runMigrations(database);

        db = database;
        console.log("✅ Database initialized successfully");
        return database;
      } catch (error) {
        lastError = error as Error;
        retries--;

        if (retries > 0) {
          console.warn(
            `⚠️ Database initialization attempt failed, retrying... (${retries} attempts left)`,
          );
          // Wait a bit before retrying
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    }

    console.error(
      "❌ Database initialization failed after all retries:",
      lastError,
    );
    initPromise = null; // Reset on error so it can be retried
    throw lastError;
  })();

  return initPromise;
}

/**
 * Get database instance (must be initialized first)
 */
export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    throw new Error("Database not initialized. Call initDatabase() first.");
  }
  return db;
}

/**
 * Close database connection
 */
export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
    initPromise = null;
    console.log("✅ Database closed");
  }
}

/**
 * Drop all tables (for testing/reset)
 */
export async function resetDatabase(): Promise<void> {
  const database = getDatabase();

  await database.execAsync(`
    DROP TABLE IF EXISTS daily_progress;
    DROP TABLE IF EXISTS streak_data;
    DROP TABLE IF EXISTS comments;
    DROP TABLE IF EXISTS workout_sets;
    DROP TABLE IF EXISTS workout_history;
    DROP TABLE IF EXISTS session_exercises;
    DROP TABLE IF EXISTS exercises;
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS programs;
    PRAGMA user_version = 0;
  `);

  console.log("✅ Database reset");

  // Reinitialize
  db = null;
  initPromise = null;
  await initDatabase();
}

/**
 * Delete database file and reinitialize (for development/debugging)
 */
export async function deleteDatabaseAndReinit(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
    initPromise = null;
  }

  try {
    await SQLite.deleteDatabaseAsync("workout.db");
    console.log("✅ Database file deleted");
  } catch (error) {
    console.warn("Database file may not exist:", error);
  }

  // Reinitialize from scratch
  await initDatabase();
}

/**
 * Execute a transaction
 */
export async function executeTransaction(
  callback: (db: SQLite.SQLiteDatabase) => Promise<void>,
): Promise<void> {
  const database = getDatabase();

  try {
    await database.execAsync("BEGIN TRANSACTION;");
    await callback(database);
    await database.execAsync("COMMIT;");
  } catch (error) {
    await database.execAsync("ROLLBACK;");
    throw error;
  }
}

/**
 * Get current ISO date string (YYYY-MM-DD)
 */
export function getCurrentDateString(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Get current ISO datetime string
 */
export function getCurrentDateTimeString(): string {
  return new Date().toISOString();
}
