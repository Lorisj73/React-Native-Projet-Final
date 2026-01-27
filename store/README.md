# Zustand Store Architecture

## Overview

This directory contains the global state management using Zustand with Immer middleware for immutable state updates.

## Stores

### 1. Workout Store (`workout-store.ts`)

Manages all workout session-related state:

- **Session configuration**: type (standard/AMRAP/HIIT/EMOM), exercises, session ID
- **Session state**: current phase, set number, timers, exercise index
- **Metrics**: total active seconds, sets completed, session timestamps
- **Comments**: global and per-exercise comments
- **Streak**: workout streak tracking
- **Repetitions**: current and target reps for repetition-based exercises

**Actions**:
- Phase transitions (start, pause, resume, complete, skip)
- Timer management (tick, start/stop)
- Reps increment/decrement
- Comments updates
- Streak management

### 2. Settings Store (`settings-store.ts`)

Manages user preferences and settings:

- **Exercise customizations**: per-exercise settings overrides
- **Rest day settings**: enabled/disabled, day of week
- **Notification settings**: enabled/disabled, time configuration
- **Theme**: color scheme preference

**Actions**:
- Load/save settings to AsyncStorage (auto-saving)
- Update individual settings
- Reset customizations

## Usage

### Importing Stores

```typescript
import { useWorkoutStore, useSettingsStore } from '@/store';
```

### Using in Components

```typescript
function MyComponent() {
  // Access specific state
  const phase = useWorkoutStore((state) => state.state.phase);
  const completeSet = useWorkoutStore((state) => state.completeSet);
  
  // Or access entire store
  const workoutStore = useWorkoutStore();
  
  return (
    <View>
      <Text>Phase: {phase}</Text>
      <Button onPress={completeSet}>Complete Set</Button>
    </View>
  );
}
```

### Store-Backed Hooks

For backward compatibility and convenience, store-backed hooks are available:

- `useWorkoutSessionWithStore()` - Complete workout session management
- `useExerciseCustomizationStore()` - Exercise customization management  
- `useRestDaySettingsStore()` - Rest day settings management
- `useWorkoutNotificationsStore()` - Notification settings management

These hooks provide the same API as the original hooks but use Zustand stores internally.

## Benefits

1. **Centralized State**: All workout and settings state in one place
2. **Performance**: Granular subscriptions prevent unnecessary re-renders
3. **DevTools**: Zustand integrates with Redux DevTools for debugging
4. **Persistence**: Automatic saving to AsyncStorage
5. **Type Safety**: Full TypeScript support with type inference
6. **Testability**: Easy to mock and test stores independently

## Migration Guide

### Old Hook Pattern
```typescript
const { state, startSession } = useWorkoutSession();
```

### New Store Pattern
```typescript
// Option 1: Direct store access
const state = useWorkoutStore((state) => state.state);
const startSession = useWorkoutStore((state) => state.startSession);

// Option 2: Store-backed hook
const { state, startSession } = useWorkoutSessionWithStore();
```

Both patterns work identically. Choose based on your preference and use case.

## Architecture Diagram

```
┌─────────────────────────────────────────┐
│          React Components               │
└────────────┬────────────────────────────┘
             │
             ├─────────────────┬──────────────────┐
             │                 │                  │
┌────────────▼─────┐  ┌────────▼────────┐  ┌─────▼──────────┐
│  Workout Store   │  │ Settings Store  │  │ Store Hooks    │
│                  │  │                 │  │                │
│ • Session State  │  │ • Customizations│  │ • useWorkout   │
│ • Metrics        │  │ • Rest Days     │  │   SessionWith  │
│ • Comments       │  │ • Notifications │  │   Store        │
│ • Streak         │  │ • Theme         │  │ • useExercise  │
└────────┬─────────┘  └────────┬────────┘  │   Customization│
         │                     │            │   Store        │
         │                     │            └────────────────┘
         └──────────┬──────────┘
                    │
         ┌──────────▼──────────┐
         │   AsyncStorage      │
         │   SQLite Database   │
         └─────────────────────┘
```

## Best Practices

1. **Selective Subscriptions**: Only subscribe to the state you need
   ```typescript
   // Good
   const phase = useWorkoutStore((state) => state.state.phase);
   
   // Avoid (causes re-renders on any store change)
   const store = useWorkoutStore();
   ```

2. **Actions Co-location**: Keep related actions together in the same store

3. **Derived State**: Use selectors or useMemo for computed values

4. **Persistence**: Settings auto-save, but workout state requires explicit persistence calls

5. **Testing**: Mock stores in tests for isolation
