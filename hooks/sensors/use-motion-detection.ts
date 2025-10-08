import { useCallback, useEffect, useRef, useState } from 'react';
import { Gyroscope } from 'expo-sensors';

export interface MotionDetectionConfig {
  threshold: number; // Gyroscope threshold for detecting movement
  sampleInterval: number; // How often to check sensor data (ms)
  minSamplesForDetection: number; // Minimum samples needed to confirm movement
}

export interface MotionState {
  isMoving: boolean;
  lastMovement: Date | null;
  currentReading: { x: number; y: number; z: number } | null;
  isListening: boolean;
}

const DEFAULT_CONFIG: MotionDetectionConfig = {
  threshold: 0.5, // Radians per second - adjust based on sensitivity needed
  sampleInterval: 100, // Check every 100ms
  minSamplesForDetection: 3, // Need 3 consecutive samples above threshold
};

/**
 * Anti-cheat motion detection hook using gyroscope sensor
 * Detects if the phone is moving during workout sessions
 *
 * @param config - Configuration options for motion detection
 * @returns Motion detection state and control functions
 */
export function useMotionDetection(config: Partial<MotionDetectionConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  const [motionState, setMotionState] = useState<MotionState>({
    isMoving: false,
    lastMovement: null,
    currentReading: null,
    isListening: false,
  });

  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const movementSamplesRef = useRef<number>(0);
  const isAvailableRef = useRef<boolean | null>(null);

  // Check if gyroscope is available
  const checkAvailability = useCallback(async () => {
    try {
      const available = await Gyroscope.isAvailableAsync();
      isAvailableRef.current = available;



      return available;
    } catch (error) {

      isAvailableRef.current = false;
      return false;
    }
  }, []);

  // Calculate motion magnitude from gyroscope data
  const calculateMotionMagnitude = useCallback((data: { x: number; y: number; z: number }): number => {
    const { x, y, z } = data;
    return Math.sqrt(x * x + y * y + z * z);
  }, []);

  // Start listening to gyroscope data
  const startListening = useCallback(async () => {
    if (motionState.isListening) return;

    const available = await checkAvailability();
    if (!available) {

      return;
    }

    try {
      // Set update interval
      Gyroscope.setUpdateInterval(finalConfig.sampleInterval);

      // Subscribe to gyroscope updates
      subscriptionRef.current = Gyroscope.addListener((data: { x: number; y: number; z: number }) => {
        const magnitude = calculateMotionMagnitude(data);
        const isCurrentlyMoving = magnitude > finalConfig.threshold;



        // Track consecutive samples above threshold
        if (isCurrentlyMoving) {
          movementSamplesRef.current += 1;
        } else {
          movementSamplesRef.current = 0;
        }

        // Update state based on sample count
        const shouldBeMoving = movementSamplesRef.current >= finalConfig.minSamplesForDetection;

        setMotionState(prev => {
          const stateChanged = prev.isMoving !== shouldBeMoving;

          return {
            ...prev,
            isMoving: shouldBeMoving,
            lastMovement: shouldBeMoving && stateChanged ? new Date() : prev.lastMovement,
            currentReading: data,
          };
        });
      });

      setMotionState(prev => ({ ...prev, isListening: true }));



    } catch (error) {

    }
  }, [
    motionState.isListening,
    checkAvailability,
    finalConfig.sampleInterval,
    finalConfig.threshold,
    finalConfig.minSamplesForDetection,
    calculateMotionMagnitude,
  ]);

  // Stop listening to gyroscope data
  const stopListening = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }

    movementSamplesRef.current = 0;

    setMotionState(prev => ({
      ...prev,
      isListening: false,
      isMoving: false,
      currentReading: null,
    }));


  }, []);

  // Get current motion status message
  const getMotionMessage = useCallback(() => {
    if (!motionState.isListening) {
      return 'Motion detection not active';
    }

    return motionState.isMoving ? 'Phone moving' : 'Phone not moving';
  }, [motionState.isListening, motionState.isMoving]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    // State
    isMoving: motionState.isMoving,
    isListening: motionState.isListening,
    lastMovement: motionState.lastMovement,
    currentReading: motionState.currentReading,
    isAvailable: isAvailableRef.current,

    // Actions
    startListening,
    stopListening,
    getMotionMessage,

    // Utils
    checkAvailability,
  };
}
