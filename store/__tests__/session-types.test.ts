/**
 * Tests for AMRAP, HIIT, and EMOM session types
 */

import { useWorkoutStore } from "../workout-store";
import type { WorkoutExercise } from "@/hooks/workout/types";

// Mock exercises for testing
const mockExercises: WorkoutExercise[] = [
  {
    name: "Push-ups",
    mode: "repetition",
    sets: 1,
    repetitionsPerSet: 10,
    standardRestSeconds: 30,
    longRestSeconds: 60,
  },
  {
    name: "Squats",
    mode: "repetition",
    sets: 1,
    repetitionsPerSet: 15,
    standardRestSeconds: 30,
    longRestSeconds: 60,
  },
];

// Helper to get fresh store state
const getStore = () => useWorkoutStore.getState();

describe("AMRAP Session Type", () => {
  beforeEach(() => {
    getStore().resetWorkout();
  });

  test("should configure AMRAP session with time limit", () => {
    getStore().configureAMRAP(600); // 10 minutes

    expect(getStore().sessionType).toBe("amrap");
    expect(getStore().amrapTimeLimit).toBe(600);
    expect(getStore().amrapRoundsCompleted).toBe(0);
  });

  test("should initialize AMRAP counters on startWorkout", () => {
    getStore().configureAMRAP(300);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    expect(getStore().amrapRoundsCompleted).toBe(0);
    expect(getStore().state.phase).toBe("countdown");
  });

  test("should cycle through exercises and increment rounds", () => {
    getStore().configureAMRAP(600);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Countdown
    getStore().tick();
    getStore().tick();
    getStore().tick();
    expect(getStore().state.phase).toBe("active");

    // Complete first exercise (Push-ups)
    getStore().completeSet();
    expect(getStore().state.currentExerciseIndex).toBe(1);
    expect(getStore().amrapRoundsCompleted).toBe(0);

    // Countdown for second exercise
    getStore().tick();
    getStore().tick();
    getStore().tick();
    expect(getStore().state.phase).toBe("active");

    // Complete second exercise (Squats) - completes first round
    getStore().completeSet();
    expect(getStore().state.currentExerciseIndex).toBe(0);
    expect(getStore().amrapRoundsCompleted).toBe(1);
  });

  test("should finish when time limit is reached", () => {
    getStore().configureAMRAP(5); // 5 seconds
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Skip countdown
    getStore().tick();
    getStore().tick();
    getStore().tick();
    expect(getStore().state.phase).toBe("active");

    // Simulate 5 seconds of active time
    for (let i = 0; i < 5; i++) {
      getStore().tick();
    }

    expect(getStore().state.phase).toBe("finished");
    expect(getStore().totalActiveSeconds).toBe(5);
  });

  test("should not use rest periods in AMRAP", () => {
    getStore().configureAMRAP(300);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Skip countdown
    getStore().tick();
    getStore().tick();
    getStore().tick();

    // Complete set
    getStore().completeSet();
    
    // Should go straight to countdown, not rest
    expect(getStore().state.phase).toBe("countdown");
    expect(getStore().state.restSecondsRemaining).toBe(0);
  });

  test("should track multiple rounds correctly", () => {
    getStore().configureAMRAP(600);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Complete 3 full rounds
    for (let round = 0; round < 3; round++) {
      for (let exercise = 0; exercise < 2; exercise++) {
        // Skip countdown
        getStore().tick();
        getStore().tick();
        getStore().tick();
        
        // Complete exercise
        getStore().completeSet();
      }
    }

    expect(getStore().amrapRoundsCompleted).toBe(3);
    expect(getStore().totalSetsCompleted).toBe(6);
  });
});

describe("HIIT Session Type", () => {
  beforeEach(() => {
    getStore().resetWorkout();
  });

  test("should configure HIIT session with intervals", () => {
    getStore().configureHIIT(30, 15, 8); // 30s work, 15s rest, 8 rounds

    expect(getStore().sessionType).toBe("hiit");
    expect(getStore().hiitWorkSeconds).toBe(30);
    expect(getStore().hiitRestSeconds).toBe(15);
    expect(getStore().hiitTotalRounds).toBe(8);
    expect(getStore().hiitCurrentRound).toBe(0);
  });

  test("should initialize HIIT round counter on startWorkout", () => {
    getStore().configureHIIT(20, 10, 5);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    expect(getStore().hiitCurrentRound).toBe(1);
  });

  test("should auto-advance after work interval", () => {
    getStore().configureHIIT(3, 2, 5); // 3s work, 2s rest
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Skip countdown
    getStore().tick();
    getStore().tick();
    getStore().tick();
    expect(getStore().state.phase).toBe("active");

    // Work interval (3 seconds)
    getStore().tick();
    getStore().tick();
    getStore().tick();

    // Should auto-advance to rest
    expect(getStore().state.phase).toBe("rest");
    expect(getStore().state.restSecondsRemaining).toBe(2);
  });

  test("should finish after all rounds complete", () => {
    getStore().configureHIIT(1, 1, 2); // 1s work, 1s rest, 2 rounds
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Round 1
    getStore().tick(); getStore().tick(); getStore().tick(); // countdown
    getStore().tick(); // work
    expect(getStore().state.phase).toBe("rest");
    getStore().tick(); // rest
    expect(getStore().hiitCurrentRound).toBe(2);

    // Round 2
    getStore().tick(); getStore().tick(); getStore().tick(); // countdown
    getStore().tick(); // work
    expect(getStore().state.phase).toBe("rest");
    getStore().tick(); // rest

    expect(getStore().state.phase).toBe("finished");
    expect(getStore().sessionEndAt).toBeDefined();
  });
});

describe("EMOM Session Type", () => {
  beforeEach(() => {
    getStore().resetWorkout();
  });

  test("should configure EMOM session", () => {
    getStore().configureEMOM(60, 10); // Every 60s, 10 rounds

    expect(getStore().sessionType).toBe("emom");
    expect(getStore().emomIntervalSeconds).toBe(60);
    expect(getStore().emomTotalRounds).toBe(10);
    expect(getStore().emomCurrentRound).toBe(0);
  });

  test("should initialize EMOM round counter on startWorkout", () => {
    getStore().configureEMOM(60, 5);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    expect(getStore().emomCurrentRound).toBe(1);
    expect(getStore().emomRoundStartTime).toBeNull();
  });

  test("should track round start time when active phase begins", () => {
    getStore().configureEMOM(60, 3);
    getStore().setExercises(mockExercises);
    getStore().startWorkout();

    // Skip countdown
    getStore().tick();
    getStore().tick();
    getStore().tick();

    expect(getStore().state.phase).toBe("active");
    expect(getStore().emomRoundStartTime).toBeDefined();
  });
});

describe("Session Type Integration", () => {
  beforeEach(() => {
    getStore().resetWorkout();
  });

  test("should reset properly between different session types", () => {
    // Configure AMRAP
    getStore().configureAMRAP(300);
    expect(getStore().sessionType).toBe("amrap");

    // Switch to HIIT
    getStore().configureHIIT(30, 15, 8);
    expect(getStore().sessionType).toBe("hiit");
    expect(getStore().hiitCurrentRound).toBe(0);

    // Switch to EMOM
    getStore().configureEMOM(60, 10);
    expect(getStore().sessionType).toBe("emom");
    expect(getStore().emomCurrentRound).toBe(0);
  });
});

  test("should finish when time limit is reached", () => {
    const store = useWorkoutStore.getState();
    store.configureAMRAP(5); // 5 seconds
    store.setExercises(mockExercises);
    store.startWorkout();

    // Skip countdown
    store.tick();
    store.tick();
    store.tick();
    expect(store.state.phase).toBe("active");

    // Simulate 5 seconds of active time
    for (let i = 0; i < 5; i++) {
      store.tick();
    }

    expect(store.state.phase).toBe("finished");
    expect(store.totalActiveSeconds).toBe(5);
  });

  test("should not use rest periods in AMRAP", () => {
    const store = useWorkoutStore.getState();
    store.configureAMRAP(300);
    store.setExercises(mockExercises);
    store.startWorkout();

    // Skip countdown
    store.tick();
    store.tick();
    store.tick();

    // Complete set
    store.completeSet();
    
    // Should go straight to countdown, not rest
    expect(store.state.phase).toBe("countdown");
    expect(store.state.restSecondsRemaining).toBe(0);
  });

  test("should track multiple rounds correctly", () => {
    const store = useWorkoutStore.getState();
    store.configureAMRAP(600);
    store.setExercises(mockExercises);
    store.startWorkout();

    // Complete 3 full rounds
    for (let round = 0; round < 3; round++) {
      for (let exercise = 0; exercise < 2; exercise++) {
        // Skip countdown
        store.tick();
        store.tick();
        store.tick();
        
        // Complete exercise
        store.completeSet();
      }
    }

    expect(store.amrapRoundsCompleted).toBe(3);
    expect(store.totalSetsCompleted).toBe(6);
  });
});

describe("HIIT Session Type", () => {
  beforeEach(() => {
    useWorkoutStore.getState().resetWorkout();
  });

  test("should configure HIIT session with intervals", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(30, 15, 8); // 30s work, 15s rest, 8 rounds

    expect(store.sessionType).toBe("hiit");
    expect(store.hiitWorkSeconds).toBe(30);
    expect(store.hiitRestSeconds).toBe(15);
    expect(store.hiitTotalRounds).toBe(8);
    expect(store.hiitCurrentRound).toBe(0);
  });

  test("should initialize HIIT round counter on startWorkout", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(20, 10, 5);
    store.setExercises(mockExercises);
    store.startWorkout();

    expect(store.hiitCurrentRound).toBe(1);
  });

  test("should auto-advance after work interval", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(3, 2, 5); // 3s work, 2s rest
    store.setExercises(mockExercises);
    store.startWorkout();

    // Skip countdown
    store.tick();
    store.tick();
    store.tick();
    expect(store.state.phase).toBe("active");

    // Work interval (3 seconds)
    store.tick();
    store.tick();
    store.tick();

    // Should auto-advance to rest
    expect(store.state.phase).toBe("rest");
    expect(store.state.restSecondsRemaining).toBe(2);
  });

  test("should progress through rounds correctly", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(2, 1, 3); // 2s work, 1s rest, 3 rounds
    store.setExercises(mockExercises);
    store.startWorkout();

    for (let round = 1; round <= 3; round++) {
      // Skip countdown
      store.tick();
      store.tick();
      store.tick();
      expect(store.state.phase).toBe("active");

      // Work interval
      store.tick();
      store.tick();
      expect(store.state.phase).toBe("rest");

      if (round < 3) {
        // Rest interval
        store.tick();
        expect(store.state.phase).toBe("countdown");
        expect(store.hiitCurrentRound).toBe(round + 1);
      } else {
        // Last round - should finish after rest
        store.tick();
        expect(store.state.phase).toBe("finished");
      }
    }
  });

  test("should finish after all rounds complete", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(1, 1, 2); // 1s work, 1s rest, 2 rounds
    store.setExercises(mockExercises);
    store.startWorkout();

    // Round 1
    store.tick(); store.tick(); store.tick(); // countdown
    store.tick(); // work
    expect(store.state.phase).toBe("rest");
    store.tick(); // rest
    expect(store.hiitCurrentRound).toBe(2);

    // Round 2
    store.tick(); store.tick(); store.tick(); // countdown
    store.tick(); // work
    expect(store.state.phase).toBe("rest");
    store.tick(); // rest

    expect(store.state.phase).toBe("finished");
    expect(store.sessionEndAt).toBeDefined();
  });

  test("should track total sets completed", () => {
    const store = useWorkoutStore.getState();
    store.configureHIIT(2, 1, 4);
    store.setExercises(mockExercises);
    store.startWorkout();

    for (let i = 0; i < 4; i++) {
      // Skip countdown
      store.tick(); store.tick(); store.tick();
      // Work
      store.tick(); store.tick();
      // Rest
      if (i < 3) store.tick();
    }

    expect(store.totalSetsCompleted).toBe(4);
  });
});

describe("EMOM Session Type", () => {
  beforeEach(() => {
    useWorkoutStore.getState().resetWorkout();
  });

  test("should configure EMOM session", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(60, 10); // Every 60s, 10 rounds

    expect(store.sessionType).toBe("emom");
    expect(store.emomIntervalSeconds).toBe(60);
    expect(store.emomTotalRounds).toBe(10);
    expect(store.emomCurrentRound).toBe(0);
  });

  test("should initialize EMOM round counter on startWorkout", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(60, 5);
    store.setExercises(mockExercises);
    store.startWorkout();

    expect(store.emomCurrentRound).toBe(1);
    expect(store.emomRoundStartTime).toBeNull();
  });

  test("should track round start time when active phase begins", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(60, 3);
    store.setExercises(mockExercises);
    store.startWorkout();

    // Skip countdown
    store.tick();
    store.tick();
    store.tick();

    expect(store.state.phase).toBe("active");
    expect(store.emomRoundStartTime).toBeDefined();
  });

  test("should calculate rest time until next interval", () => {
    const store = useWorkoutStore.getState();
    const now = Date.now();
    
    // Override store state for testing
    useWorkoutStore.setState({
      sessionType: "emom",
      emomIntervalSeconds: 60,
      emomTotalRounds: 3,
      emomCurrentRound: 1,
      sessionStartAt: now,
      exercises: mockExercises,
      state: {
        ...useWorkoutStore.getState().state,
        phase: "active",
        activeSeconds: 20, // Finished in 20 seconds
      },
    });

    // Complete the set
    store.completeSet();

    // Should be in rest phase
    expect(store.state.phase).toBe("rest");
    // Rest should be approximately 40s (60s interval - 20s work)
    expect(store.state.restSecondsRemaining).toBeGreaterThan(35);
    expect(store.state.restSecondsRemaining).toBeLessThanOrEqual(60);
  });

  test("should progress through rounds", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(5, 3); // 5s intervals, 3 rounds
    store.setExercises(mockExercises);
    store.startWorkout();

    // Round 1
    store.tick(); store.tick(); store.tick(); // countdown
    expect(store.emomCurrentRound).toBe(1);
    
    // Complete quickly
    store.completeSet();
    expect(store.state.phase).toBe("rest");

    // Wait through rest (with some buffer time)
    for (let i = 0; i < 10; i++) {
      if (store.state.phase === "rest") {
        store.tick();
      }
    }

    // Should be in countdown for round 2
    expect(store.emomCurrentRound).toBe(2);
  });

  test("should finish after all rounds complete", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(3, 2); // 3s intervals, 2 rounds
    store.setExercises(mockExercises);
    store.startWorkout();

    // Round 1
    store.tick(); store.tick(); store.tick();
    store.completeSet();
    for (let i = 0; i < 5; i++) {
      if (store.state.phase === "rest") store.tick();
    }

    // Round 2
    store.tick(); store.tick(); store.tick();
    store.completeSet();
    
    // Should finish
    expect(store.state.phase).toBe("finished");
  });

  test("should not allow more rounds than configured", () => {
    const store = useWorkoutStore.getState();
    store.configureEMOM(10, 2);
    store.setExercises(mockExercises);
    store.startWorkout();

    // Complete 2 rounds
    for (let i = 0; i < 2; i++) {
      store.tick(); store.tick(); store.tick();
      store.completeSet();
      if (i < 1) {
        for (let j = 0; j < 15; j++) {
          if (store.state.phase === "rest") store.tick();
        }
      }
    }

    expect(store.state.phase).toBe("finished");
    expect(store.emomCurrentRound).toBe(2);
  });
});

describe("Session Type Integration", () => {
  beforeEach(() => {
    useWorkoutStore.getState().resetWorkout();
  });

  test("should reset properly between different session types", () => {
    const store = useWorkoutStore.getState();

    // Configure AMRAP
    store.configureAMRAP(300);
    expect(store.sessionType).toBe("amrap");

    // Switch to HIIT
    store.configureHIIT(30, 15, 8);
    expect(store.sessionType).toBe("hiit");
    expect(store.hiitCurrentRound).toBe(0);

    // Switch to EMOM
    store.configureEMOM(60, 10);
    expect(store.sessionType).toBe("emom");
    expect(store.emomCurrentRound).toBe(0);
  });

  test("should handle pause/resume for all session types", () => {
    const sessionTypes = [
      { config: () => useWorkoutStore.getState().configureAMRAP(300) },
      { config: () => useWorkoutStore.getState().configureHIIT(30, 15, 5) },
      { config: () => useWorkoutStore.getState().configureEMOM(60, 5) },
    ];

    sessionTypes.forEach(({ config }) => {
      useWorkoutStore.getState().resetWorkout();
      const store = useWorkoutStore.getState();
      
      config();
      store.setExercises(mockExercises);
      store.startWorkout();

      // Skip to active phase
      store.tick(); store.tick(); store.tick();
      expect(store.state.phase).toBe("active");

      // Pause
      store.pauseWorkout();
      expect(store.state.phase).toBe("paused");
      expect(store.state.pausedPhase).toBe("active");

      // Resume
      store.resumeWorkout();
      expect(store.state.phase).toBe("active");
    });
  });

  test("should track metrics correctly for each session type", () => {
    const store = useWorkoutStore.getState();

    // Test AMRAP
    store.configureAMRAP(10);
    store.setExercises(mockExercises);
    store.startWorkout();
    store.tick(); store.tick(); store.tick();
    for (let i = 0; i < 5; i++) store.tick();
    expect(store.totalActiveSeconds).toBe(5);

    // Reset and test HIIT
    store.resetWorkout();
    store.configureHIIT(2, 1, 2);
    store.setExercises(mockExercises);
    store.startWorkout();
    store.tick(); store.tick(); store.tick();
    store.tick(); store.tick();
    expect(store.totalActiveSeconds).toBe(2);

    // Reset and test EMOM
    store.resetWorkout();
    store.configureEMOM(5, 2);
    store.setExercises(mockExercises);
    store.startWorkout();
    store.tick(); store.tick(); store.tick();
    store.tick(); store.tick();
    expect(store.totalActiveSeconds).toBe(2);
  });
});
