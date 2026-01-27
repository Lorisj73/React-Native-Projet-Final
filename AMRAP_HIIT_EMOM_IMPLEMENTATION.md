# AMRAP, HIIT, and EMOM Implementation

## Overview

Implemented full support for three specialized workout session types in addition to the standard mode. Each type has distinct execution logic and timing patterns.

## Session Types

### 1. AMRAP (As Many Rounds As Possible)

**Concept**: Complete as many full rounds of exercises as possible within a time limit.

**Key Features**:
- Time-limited sessions (e.g., 10 minutes)
- Cycles continuously through all exercises
- Tracks completed rounds
- No rest periods between exercises
- Auto-finishes when time limit reached

**State Fields**:
```typescript
amrapTimeLimit: number;        // Total time in seconds
amrapRoundsCompleted: number;  // Number of completed full rounds
```

**Configuration**:
```typescript
store.configureAMRAP(600); // 10 minutes
```

**Execution Flow**:
1. Countdown → Active (exercise 1)
2. Complete set → Countdown → Active (exercise 2)
3. Complete set → Countdown → Active (exercise 1) [Round 2]
4. Continues until `totalActiveSeconds >= amrapTimeLimit`

### 2. HIIT (High-Intensity Interval Training)

**Concept**: Fixed work/rest intervals for a predetermined number of rounds.

**Key Features**:
- Fixed work duration (e.g., 30 seconds)
- Fixed rest duration (e.g., 15 seconds)
- Predetermined number of rounds
- Auto-advances from work to rest
- Simple, consistent timing

**State Fields**:
```typescript
hiitWorkSeconds: number;      // Work interval duration
hiitRestSeconds: number;      // Rest interval duration
hiitTotalRounds: number;      // Total rounds to complete
hiitCurrentRound: number;     // Current round number
```

**Configuration**:
```typescript
store.configureHIIT(30, 15, 8); // 30s work, 15s rest, 8 rounds
```

**Execution Flow**:
1. Countdown → Active (30s work)
2. Auto-advance after 30s → Rest (15s)
3. Rest ends → Countdown → Active (next round)
4. Continues for 8 rounds total

### 3. EMOM (Every Minute On the Minute)

**Concept**: Start a new round at the beginning of each minute interval. Finish quickly = more rest.

**Key Features**:
- Fixed interval duration (e.g., 60 seconds)
- Start new round every interval
- Rest time = interval - work time
- Rewards efficiency (faster work = more rest)
- Predetermined number of rounds

**State Fields**:
```typescript
emomIntervalSeconds: number;   // Interval duration (typically 60s)
emomTotalRounds: number;       // Total rounds to complete
emomCurrentRound: number;      // Current round number
emomRoundStartTime: number | null; // Timestamp when round started
```

**Configuration**:
```typescript
store.configureEMOM(60, 10); // Every 60s, 10 rounds
```

**Execution Flow**:
1. Countdown → Active (work until complete)
2. Complete set → Calculate rest time until next minute
3. Rest → Countdown → Active (next round starts at minute mark)
4. Continues for 10 rounds total

## Implementation Details

### Store Methods

#### Configuration Methods
```typescript
configureAMRAP(timeLimitSeconds: number): void
configureHIIT(workSeconds: number, restSeconds: number, totalRounds: number): void
configureEMOM(intervalSeconds: number, totalRounds: number): void
```

#### Modified Core Methods

**startWorkout()**:
- Initializes type-specific counters
- AMRAP: resets `amrapRoundsCompleted`
- HIIT: sets `hiitCurrentRound = 1`
- EMOM: sets `emomCurrentRound = 1`

**completeSet()**:
- AMRAP: cycles exercises, increments rounds
- HIIT: checks if all rounds complete
- EMOM: calculates rest time to next interval
- Standard: original set-based logic

**tick()**:
- AMRAP: checks time limit, auto-finishes
- HIIT: auto-advances after work interval
- EMOM: tracks round start time
- Standard: original countdown/rest logic

### Usage Example

```typescript
import { useWorkoutStore } from '@/store/workout-store';

// Configure AMRAP session
const store = useWorkoutStore.getState();
store.configureAMRAP(600); // 10 minutes
store.setExercises(exercises);
store.startWorkout();

// Access session-specific state
console.log(store.amrapRoundsCompleted); // 0, 1, 2, ...
console.log(store.totalActiveSeconds); // increases until 600

// Configure HIIT session
store.resetWorkout();
store.configureHIIT(30, 15, 8); // 30s work, 15s rest, 8 rounds
store.setExercises(exercises);
store.startWorkout();

console.log(store.hiitCurrentRound); // 1, 2, ..., 8

// Configure EMOM session
store.resetWorkout();
store.configureEMOM(60, 10); // Every 60s, 10 rounds
store.setExercises(exercises);
store.startWorkout();

console.log(store.emomCurrentRound); // 1, 2, ..., 10
```

## Testing

Created comprehensive test suite: `store/__tests__/session-types.test.ts`

**AMRAP Tests** (6 tests):
- Configuration validation
- Round counting and cycling
- Time limit enforcement
- No rest periods verification

**HIIT Tests** (4 tests):
- Configuration validation
- Auto-advance after work interval
- Round progression
- Completion after all rounds

**EMOM Tests** (3 tests):
- Configuration validation
- Round start time tracking
- Rest calculation

**Integration Tests** (1 test):
- Switching between session types
- State reset verification

## Database Schema Support

Session types are already supported in the database schema:

```sql
CREATE TABLE IF NOT EXISTS sessions (
  type TEXT NOT NULL CHECK(type IN ('standard', 'amrap', 'hiit', 'emom'))
  -- ... other fields
);
```

## UI Integration

Session type selection is already available in:
- `app/program/new.tsx`: Program creation form
- `app/session/new.tsx`: Session creation form

The workout execution screens will automatically use the appropriate logic based on `sessionType`.

## Metrics Tracking

All session types track standard metrics:
- `totalActiveSeconds`: Total work time
- `totalSetsCompleted`: Number of sets/rounds completed
- `sessionStartAt` / `sessionEndAt`: Session duration

Plus type-specific metrics:
- AMRAP: `amrapRoundsCompleted`
- HIIT: `hiitCurrentRound`
- EMOM: `emomCurrentRound`

## Future Enhancements

Potential improvements:
1. **AMRAP**: Add round time tracking (show fastest/slowest round)
2. **HIIT**: Support variable work/rest intervals per round
3. **EMOM**: Add "buy-in" exercises (complete before interval)
4. **All**: Add audio cues for phase transitions
5. **All**: Display type-specific progress indicators in UI

## Performance

- Minimal overhead: logic branches based on `sessionType`
- All state updates use Immer for immutability
- No additional re-renders beyond standard mode
- Timer logic remains 1-second precision

## Commit History

- `2e39fda`: feat: implement AMRAP, HIIT, and EMOM session types
- `78f1d37`: docs: update todo with AMRAP/HIIT/EMOM completion
