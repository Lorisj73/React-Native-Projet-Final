import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMotionDetection } from './use-motion-detection';

export interface CheatEvent {
  type: 'motion' | 'app_background';
  timestamp: Date;
  details?: string;
}

export interface AntiCheatState {
  isActive: boolean;
  cheatCount: number;
  lastCheatEvent: CheatEvent | null;
  cheatEvents: CheatEvent[];
  isCurrentlyCheating: boolean;
  cheatMessage: string;
  delayActive: boolean;
  pendingCheat: CheatEvent | null;
  showCheatPopup: boolean;
  disabledUntil: number;
}



interface AntiCheatConfig {
  enableMotionDetection: boolean;
  enableAppStateDetection: boolean;
  motionThreshold: number;
  resetOnSessionStart: boolean;
  activationDelayMs: number;
}

const DEFAULT_CONFIG: AntiCheatConfig = {
  enableMotionDetection: true,
  enableAppStateDetection: true,
  motionThreshold: 0.3,
  resetOnSessionStart: false,
  activationDelayMs: 5000, // 3s countdown + 2s delay = 5s total
};

const CHEAT_STORAGE_KEY = 'anti_cheat_session_data';

/**
 * Comprehensive anti-cheat detection system
 * Monitors both motion detection and app state changes
 * Tracks cheat count during workout sessions with persistence
 */
export function useAntiCheat(config: Partial<AntiCheatConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  const [antiCheatState, setAntiCheatState] = useState<AntiCheatState>({
    isActive: false,
    cheatCount: 0,
    lastCheatEvent: null,
    cheatEvents: [],
    isCurrentlyCheating: false,
    cheatMessage: 'No cheating detected',
    delayActive: false,
    pendingCheat: null,
    showCheatPopup: false,
    disabledUntil: 0,
  });

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const sessionActiveRef = useRef<boolean>(false);
  const activationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Motion detection hook
  const motionDetection = useMotionDetection({
    threshold: finalConfig.motionThreshold,
    sampleInterval: 200,
    minSamplesForDetection: 2,
  });

  // Load persisted cheat data on mount
  useEffect(() => {
    const loadPersistedData = async () => {
      try {
        const stored = await AsyncStorage.getItem(CHEAT_STORAGE_KEY);
        if (stored) {
          const data = JSON.parse(stored);
          setAntiCheatState(prev => ({
            ...prev,
            cheatCount: data.cheatCount || 0,
            cheatEvents: (data.cheatEvents || []).map((e: any) => ({
              ...e,
              timestamp: new Date(e.timestamp),
            })),
          }));
        }
      } catch (error) {
        // Ignore errors, start fresh
      }
    };

    void loadPersistedData();
  }, []);

  // Persist cheat data whenever it changes
  const persistCheatData = useCallback(async (count: number, events: CheatEvent[]) => {
    try {
      const data = {
        cheatCount: count,
        cheatEvents: events,
        lastUpdated: new Date().toISOString(),
      };
      await AsyncStorage.setItem(CHEAT_STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      // Ignore persistence errors
    }
  }, []);

  // Show cheat popup instead of automatically recording
  const triggerCheatPopup = useCallback((type: CheatEvent['type'], details?: string) => {
    // Only trigger if detection is active (after delay period) and not disabled
    const now = Date.now();
    if (!antiCheatState.delayActive || antiCheatState.showCheatPopup || now < antiCheatState.disabledUntil) {
      return;
    }

    const event: CheatEvent = {
      type,
      timestamp: new Date(),
      details,
    };

    setAntiCheatState(prev => ({
      ...prev,
      pendingCheat: event,
      showCheatPopup: true,
      isCurrentlyCheating: true,
    }));
  }, [antiCheatState.delayActive, antiCheatState.showCheatPopup]);

  // Record cheat event after user decision
  const recordCheatEvent = useCallback(async (event: CheatEvent) => {
    const newCount = antiCheatState.cheatCount + 1;
    const newEvents = [...antiCheatState.cheatEvents, event];

    // Persist the updated data
    await persistCheatData(newCount, newEvents);

    setAntiCheatState(prev => ({
      ...prev,
      cheatCount: newCount,
      lastCheatEvent: event,
      cheatEvents: newEvents,
    }));
  }, [antiCheatState.cheatCount, antiCheatState.cheatEvents, persistCheatData]);

  // Handle app state changes
  const handleAppStateChange = useCallback((nextAppState: AppStateStatus) => {
    const previousState = appStateRef.current;
    appStateRef.current = nextAppState;

    // Only track as cheating if session is active, delay period is over, and app state detection is enabled
    if (!sessionActiveRef.current || !antiCheatState.delayActive || !finalConfig.enableAppStateDetection) {
      return;
    }

    // Detect when app goes to background or inactive
    if (
      (previousState === 'active' && (nextAppState === 'background' || nextAppState === 'inactive')) ||
      (previousState === 'inactive' && nextAppState === 'background')
    ) {
      let details = '';
      switch (nextAppState) {
        case 'background':
          details = 'App minimized or switched to another app';
          break;
        case 'inactive':
          details = 'Notification center or control center opened';
          break;
      }

      triggerCheatPopup('app_background', details);
    }
  }, [antiCheatState.delayActive, finalConfig.enableAppStateDetection, triggerCheatPopup]);

  // Monitor motion detection changes
  useEffect(() => {
    if (!sessionActiveRef.current || !antiCheatState.delayActive || !finalConfig.enableMotionDetection) {
      return;
    }

    if (motionDetection.isMoving) {
      triggerCheatPopup('motion', 'Phone movement detected during exercise');
    }
  }, [motionDetection.isMoving, antiCheatState.delayActive, finalConfig.enableMotionDetection, triggerCheatPopup]);

  // Setup app state listener
  useEffect(() => {
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, [handleAppStateChange]);

  // Update cheat message based on current state
  useEffect(() => {
    let message = 'No cheating detected';

    if (antiCheatState.isCurrentlyCheating && antiCheatState.lastCheatEvent) {
      const event = antiCheatState.lastCheatEvent;
      switch (event.type) {
        case 'motion':
          message = 'CHEAT: Phone moving!';
          break;
        case 'app_background':
          message = 'CHEAT: App backgrounded!';
          break;
      }
    } else if (antiCheatState.cheatCount > 0) {
      message = `${antiCheatState.cheatCount} cheat(s) detected this session`;
    }

    setAntiCheatState(prev => ({
      ...prev,
      cheatMessage: message,
    }));
  }, [antiCheatState.isCurrentlyCheating, antiCheatState.lastCheatEvent, antiCheatState.cheatCount]);

  // Start anti-cheat monitoring with delay
  const startMonitoring = useCallback(async () => {
    sessionActiveRef.current = true;

    // Clear any existing timeout
    if (activationTimeoutRef.current) {
      clearTimeout(activationTimeoutRef.current);
    }

    // Reset cheat count if configured to do so
    if (finalConfig.resetOnSessionStart) {
      const resetState = {
        cheatCount: 0,
        cheatEvents: [],
        lastCheatEvent: null,
        isCurrentlyCheating: false,
      };

      setAntiCheatState(prev => ({
        ...prev,
        ...resetState,
      }));

      // Clear persisted data
      await AsyncStorage.removeItem(CHEAT_STORAGE_KEY);
    }

    // Start motion detection immediately (but it won't record cheats until delay is over)
    if (finalConfig.enableMotionDetection) {
      await motionDetection.startListening();
    }

    setAntiCheatState(prev => ({
      ...prev,
      isActive: true,
      delayActive: false,
    }));

    // Start actual cheat detection after delay (countdown + 2 seconds)
    activationTimeoutRef.current = setTimeout(() => {
      setAntiCheatState(prev => ({
        ...prev,
        delayActive: true,
      }));
    }, finalConfig.activationDelayMs);
  }, [
    finalConfig.resetOnSessionStart,
    finalConfig.enableMotionDetection,
    finalConfig.activationDelayMs,
    motionDetection,
  ]);

  // Stop anti-cheat monitoring
  const stopMonitoring = useCallback(() => {
    sessionActiveRef.current = false;

    // Clear activation timeout
    if (activationTimeoutRef.current) {
      clearTimeout(activationTimeoutRef.current);
      activationTimeoutRef.current = null;
    }

    // Stop motion detection
    motionDetection.stopListening();

    setAntiCheatState(prev => ({
      ...prev,
      isActive: false,
      delayActive: false,
      isCurrentlyCheating: false,
    }));
  }, [motionDetection]);

  // Get cheat statistics
  const getCheatStats = useCallback(() => {
    const motionCheats = antiCheatState.cheatEvents.filter(e => e.type === 'motion').length;
    const appBackgroundCheats = antiCheatState.cheatEvents.filter(e => e.type === 'app_background').length;

    return {
      total: antiCheatState.cheatCount,
      motionCheats,
      appBackgroundCheats,
      events: antiCheatState.cheatEvents,
    };
  }, [antiCheatState.cheatEvents, antiCheatState.cheatCount]);

  // Reset cheat count manually
  const resetCheatCount = useCallback(async () => {
    setAntiCheatState(prev => ({
      ...prev,
      cheatCount: 0,
      cheatEvents: [],
      lastCheatEvent: null,
      isCurrentlyCheating: false,
    }));

    // Clear persisted data
    await AsyncStorage.removeItem(CHEAT_STORAGE_KEY);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (activationTimeoutRef.current) {
        clearTimeout(activationTimeoutRef.current);
      }
    };
  }, []);

  // Handle cheat popup actions
  const handleUseFreeze = useCallback(async () => {
    if (antiCheatState.pendingCheat) {
      // Don't record the cheat, just close popup
      setAntiCheatState(prev => ({
        ...prev,
        pendingCheat: null,
        showCheatPopup: false,
        isCurrentlyCheating: false,
      }));
      return true; // Signal that freeze was used
    }
    return false;
  }, [antiCheatState.pendingCheat]);

  const handleResetStreak = useCallback(async () => {
    if (antiCheatState.pendingCheat) {
      // Record the cheat and close popup
      await recordCheatEvent(antiCheatState.pendingCheat);
      setAntiCheatState(prev => ({
        ...prev,
        pendingCheat: null,
        showCheatPopup: false,
        isCurrentlyCheating: false,
      }));
      return true; // Signal that streak should be reset
    }
    return false;
  }, [antiCheatState.pendingCheat, recordCheatEvent]);

  const closeCheatPopup = useCallback(() => {
    const disableUntil = Date.now() + 5000; // Disable for 5 seconds
    setAntiCheatState(prev => ({
      ...prev,
      pendingCheat: null,
      showCheatPopup: false,
      isCurrentlyCheating: false,
      disabledUntil: disableUntil,
    }));
  }, []);

  return {
    // State
    isActive: antiCheatState.isActive,
    delayActive: antiCheatState.delayActive,
    cheatCount: antiCheatState.cheatCount,
    isCurrentlyCheating: antiCheatState.isCurrentlyCheating,
    cheatMessage: antiCheatState.cheatMessage,
    lastCheatEvent: antiCheatState.lastCheatEvent,
    showCheatPopup: antiCheatState.showCheatPopup,
    pendingCheat: antiCheatState.pendingCheat,

    // Motion detection passthrough
    isPhoneMoving: motionDetection.isMoving,
    motionDetectionActive: motionDetection.isListening,

    // Actions
    startMonitoring,
    stopMonitoring,
    resetCheatCount,
    getCheatStats,
    handleUseFreeze,
    handleResetStreak,
    closeCheatPopup,
  };
}
