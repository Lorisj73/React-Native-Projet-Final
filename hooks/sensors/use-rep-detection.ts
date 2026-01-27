import { Accelerometer } from "expo-sensors";
import { useCallback, useEffect, useRef, useState } from "react";

export interface RepDetectionConfig {
  threshold: number; // Acceleration threshold for detecting a rep (m/s²)
  cooldownMs: number; // Minimum time between reps to avoid double-counting
  sampleInterval: number; // How often to check sensor data (ms)
}

export interface RepDetectionState {
  totalReps: number;
  lastRepTime: Date | null;
  isListening: boolean;
  currentMagnitude: number;
}

const DEFAULT_CONFIG: RepDetectionConfig = {
  threshold: 12, // m/s² - adjust based on exercise intensity (lowered for better detection)
  cooldownMs: 500, // 500ms minimum between reps
  sampleInterval: 50, // Check every 50ms for responsive detection
};

/**
 * Automatic repetition detection hook using accelerometer
 * Detects movement peaks and counts them as repetitions
 *
 * @param config - Configuration options for rep detection
 * @param onRepDetected - Callback fired when a rep is detected
 * @returns Rep detection state and control functions
 */
export function useRepDetection(
  config: Partial<RepDetectionConfig> = {},
  onRepDetected?: () => void,
) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };

  const [state, setState] = useState<RepDetectionState>({
    totalReps: 0,
    lastRepTime: null,
    isListening: false,
    currentMagnitude: 0,
  });

  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const lastRepTimeRef = useRef<number>(0);
  const previousMagnitudeRef = useRef<number>(0);
  const isRisingRef = useRef<boolean>(false);

  // Calculate total acceleration magnitude
  const calculateMagnitude = useCallback(
    (data: { x: number; y: number; z: number }): number => {
      const { x, y, z } = data;
      // Total acceleration including gravity
      return Math.sqrt(x * x + y * y + z * z);
    },
    [],
  );

  // Start listening to accelerometer data
  const startListening = useCallback(async () => {
    if (state.isListening) return;

    try {
      const available = await Accelerometer.isAvailableAsync();
      if (!available) {
        console.warn("Accelerometer not available on this device");
        return;
      }

      // Set update interval
      Accelerometer.setUpdateInterval(finalConfig.sampleInterval);

      // Subscribe to accelerometer updates
      subscriptionRef.current = Accelerometer.addListener(
        (data: { x: number; y: number; z: number }) => {
          const magnitude = calculateMagnitude(data);
          const now = Date.now();

          // Log for debugging (remove in production)
          console.log(`📊 Magnitude: ${magnitude.toFixed(2)} m/s²`);

          // Detect peaks: magnitude rising then falling above threshold
          const isCurrentlyRising = magnitude > previousMagnitudeRef.current;

          // Peak detected: was rising, now falling, and above threshold
          if (
            isRisingRef.current &&
            !isCurrentlyRising &&
            magnitude > finalConfig.threshold &&
            now - lastRepTimeRef.current > finalConfig.cooldownMs
          ) {
            // Rep detected!
            console.log(`✅ REP DETECTED! Magnitude: ${magnitude.toFixed(2)} m/s²`);
            lastRepTimeRef.current = now;

            setState((prev) => ({
              ...prev,
              totalReps: prev.totalReps + 1,
              lastRepTime: new Date(),
              currentMagnitude: magnitude,
            }));

            // Trigger callback
            if (onRepDetected) {
              onRepDetected();
            }
          }

          // Update tracking variables
          previousMagnitudeRef.current = magnitude;
          isRisingRef.current = isCurrentlyRising;

          // Update current magnitude for display
          setState((prev) => ({
            ...prev,
            currentMagnitude: magnitude,
          }));
        },
      );

      setState((prev) => ({ ...prev, isListening: true }));
      console.log("Rep detection started");
    } catch (error) {
      console.error("Failed to start rep detection:", error);
    }
  }, [
    state.isListening,
    finalConfig.sampleInterval,
    finalConfig.threshold,
    finalConfig.cooldownMs,
    calculateMagnitude,
    onRepDetected,
  ]);

  // Stop listening to accelerometer data
  const stopListening = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }

    previousMagnitudeRef.current = 0;
    isRisingRef.current = false;

    setState((prev) => ({
      ...prev,
      isListening: false,
      currentMagnitude: 0,
    }));

    console.log("Rep detection stopped");
  }, []);

  // Reset rep count
  const resetReps = useCallback(() => {
    setState((prev) => ({
      ...prev,
      totalReps: 0,
      lastRepTime: null,
    }));
    lastRepTimeRef.current = 0;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    // State
    totalReps: state.totalReps,
    lastRepTime: state.lastRepTime,
    isListening: state.isListening,
    currentMagnitude: state.currentMagnitude,

    // Actions
    startListening,
    stopListening,
    resetReps,
  };
}
