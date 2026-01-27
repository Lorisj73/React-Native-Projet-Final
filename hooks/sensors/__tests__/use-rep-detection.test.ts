/**
 * Tests for useRepDetection hook
 * Tests automatic repetition detection using accelerometer data
 */

import { act, renderHook } from "@testing-library/react-hooks";
import { Accelerometer } from "expo-sensors";
import { useRepDetection } from "../use-rep-detection";

// Mock expo-sensors
jest.mock("expo-sensors", () => ({
  Accelerometer: {
    isAvailableAsync: jest.fn(),
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(),
  },
}));

describe("useRepDetection", () => {
  let mockListenerCallback: (data: { x: number; y: number; z: number }) => void;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup default mocks
    (Accelerometer.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Accelerometer.addListener as jest.Mock).mockImplementation((callback) => {
      mockListenerCallback = callback;
      return { remove: jest.fn() };
    });
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useRepDetection());

    expect(result.current.totalReps).toBe(0);
    expect(result.current.lastRepTime).toBeNull();
    expect(result.current.isListening).toBe(false);
    expect(result.current.currentMagnitude).toBe(0);
  });

  it("should start listening to accelerometer", async () => {
    const { result } = renderHook(() => useRepDetection());

    await act(async () => {
      await result.current.startListening();
    });

    expect(Accelerometer.isAvailableAsync).toHaveBeenCalled();
    expect(Accelerometer.setUpdateInterval).toHaveBeenCalledWith(50);
    expect(Accelerometer.addListener).toHaveBeenCalled();
    expect(result.current.isListening).toBe(true);
  });

  it("should detect a rep when magnitude rises then falls above threshold", async () => {
    const onRepDetected = jest.fn();
    const { result } = renderHook(() =>
      useRepDetection({ threshold: 15, cooldownMs: 100 }, onRepDetected),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // Simulate accelerometer readings that form a peak
    act(() => {
      // Rising phase
      mockListenerCallback({ x: 5, y: 5, z: 5 }); // mag ~8.66
      mockListenerCallback({ x: 10, y: 10, z: 10 }); // mag ~17.32 (rising)
      mockListenerCallback({ x: 12, y: 12, z: 12 }); // mag ~20.78 (peak)

      // Falling phase - should trigger rep detection
      mockListenerCallback({ x: 10, y: 10, z: 10 }); // mag ~17.32 (falling, above threshold)
    });

    expect(result.current.totalReps).toBe(1);
    expect(onRepDetected).toHaveBeenCalledTimes(1);
    expect(result.current.lastRepTime).not.toBeNull();
  });

  it("should not detect rep if magnitude is below threshold", async () => {
    const onRepDetected = jest.fn();
    const { result } = renderHook(() =>
      useRepDetection({ threshold: 15, cooldownMs: 100 }, onRepDetected),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // Simulate low-magnitude movement (below threshold)
    act(() => {
      mockListenerCallback({ x: 2, y: 2, z: 2 }); // mag ~3.46
      mockListenerCallback({ x: 3, y: 3, z: 3 }); // mag ~5.19
      mockListenerCallback({ x: 2, y: 2, z: 2 }); // mag ~3.46 (falling but below threshold)
    });

    expect(result.current.totalReps).toBe(0);
    expect(onRepDetected).not.toHaveBeenCalled();
  });

  it("should respect cooldown period between reps", async () => {
    const onRepDetected = jest.fn();
    const { result } = renderHook(() =>
      useRepDetection({ threshold: 15, cooldownMs: 1000 }, onRepDetected),
    );

    await act(async () => {
      await result.current.startListening();
    });

    // First rep
    act(() => {
      mockListenerCallback({ x: 5, y: 5, z: 5 });
      mockListenerCallback({ x: 12, y: 12, z: 12 }); // Rising
      mockListenerCallback({ x: 10, y: 10, z: 10 }); // Falling - triggers rep
    });

    expect(result.current.totalReps).toBe(1);

    // Try second rep immediately (should be ignored due to cooldown)
    act(() => {
      mockListenerCallback({ x: 5, y: 5, z: 5 });
      mockListenerCallback({ x: 12, y: 12, z: 12 }); // Rising
      mockListenerCallback({ x: 10, y: 10, z: 10 }); // Falling - should be ignored
    });

    expect(result.current.totalReps).toBe(1); // Still 1, not 2
    expect(onRepDetected).toHaveBeenCalledTimes(1);
  });

  it("should reset reps to zero", async () => {
    const { result } = renderHook(() => useRepDetection());

    await act(async () => {
      await result.current.startListening();
    });

    // Simulate rep detection
    act(() => {
      mockListenerCallback({ x: 5, y: 5, z: 5 });
      mockListenerCallback({ x: 12, y: 12, z: 12 });
      mockListenerCallback({ x: 10, y: 10, z: 10 });
    });

    expect(result.current.totalReps).toBe(1);

    // Reset
    act(() => {
      result.current.resetReps();
    });

    expect(result.current.totalReps).toBe(0);
    expect(result.current.lastRepTime).toBeNull();
  });

  it("should stop listening and clean up", async () => {
    const mockRemove = jest.fn();
    (Accelerometer.addListener as jest.Mock).mockReturnValue({
      remove: mockRemove,
    });

    const { result } = renderHook(() => useRepDetection());

    await act(async () => {
      await result.current.startListening();
    });

    expect(result.current.isListening).toBe(true);

    act(() => {
      result.current.stopListening();
    });

    expect(mockRemove).toHaveBeenCalled();
    expect(result.current.isListening).toBe(false);
    expect(result.current.currentMagnitude).toBe(0);
  });

  it("should handle accelerometer unavailability gracefully", async () => {
    (Accelerometer.isAvailableAsync as jest.Mock).mockResolvedValue(false);

    const consoleSpy = jest.spyOn(console, "warn").mockImplementation();
    const { result } = renderHook(() => useRepDetection());

    await act(async () => {
      await result.current.startListening();
    });

    expect(consoleSpy).toHaveBeenCalledWith(
      "Accelerometer not available on this device",
    );
    expect(result.current.isListening).toBe(false);

    consoleSpy.mockRestore();
  });
});
