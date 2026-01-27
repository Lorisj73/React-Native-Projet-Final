/**
 * Tests for Cold Streak Hook
 */

import * as coldStreakRepo from "@/services/database/cold-streak-repository";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useColdStreak } from "../use-cold-streak";

jest.mock("@/services/database/cold-streak-repository");

describe("useColdStreak", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
      points: 0,
      consecutiveDays: 0,
    });
  });

  it("should initialize with default state", async () => {
    const { result } = renderHook(() => useColdStreak());

    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });

    expect(result.current.points).toBe(0);
    expect(result.current.consecutiveDays).toBe(0);
    expect(result.current.canRestoreStreak).toBe(false);
    expect(result.current.daysUntilNextPoint).toBe(6);
  });

  it("should load existing cold streak data", async () => {
    (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
      points: 2,
      consecutiveDays: 8,
    });

    const { result } = renderHook(() => useColdStreak());

    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });

    expect(result.current.points).toBe(2);
    expect(result.current.consecutiveDays).toBe(8);
    expect(result.current.canRestoreStreak).toBe(true);
    expect(result.current.daysUntilNextPoint).toBe(4); // 12 - 8 = 4
  });

  describe("recordWorkout", () => {
    it("should increment consecutive days", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 0,
        consecutiveDays: 3,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      await act(async () => {
        await result.current.recordWorkout();
      });

      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalledWith({
        consecutiveDays: 4,
        points: 0,
      });
    });

    it("should award point every 6 days", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 0,
        consecutiveDays: 5,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      await act(async () => {
        await result.current.recordWorkout();
      });

      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalledWith({
        consecutiveDays: 6,
        points: 1,
      });
    });

    it("should award multiple points correctly", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 1,
        consecutiveDays: 11,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      await act(async () => {
        await result.current.recordWorkout();
      });

      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalledWith({
        consecutiveDays: 12,
        points: 2, // Gets second point at day 12
      });
    });
  });

  describe("useStreakRestore", () => {
    it("should not restore if no points available", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 0,
        consecutiveDays: 5,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      let restored = false;
      await act(async () => {
        restored = await result.current.useStreakRestore();
      });

      expect(restored).toBe(false);
      expect(coldStreakRepo.saveColdStreakData).not.toHaveBeenCalled();
    });

    it("should restore streak and use point", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 2,
        consecutiveDays: 10,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      let restored = false;
      await act(async () => {
        restored = await result.current.useStreakRestore();
      });

      expect(restored).toBe(true);
      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalledWith({
        consecutiveDays: 10,
        points: 1, // Used 1 point
      });
    });

    it("should update state after using restore", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 1,
        consecutiveDays: 6,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
        expect(result.current.points).toBe(1);
      });

      await act(async () => {
        await result.current.useStreakRestore();
      });

      await waitFor(() => {
        expect(result.current.points).toBe(0);
        expect(result.current.canRestoreStreak).toBe(false);
      });
    });
  });

  describe("resetConsecutiveDays", () => {
    it("should reset consecutive days to 0", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 2,
        consecutiveDays: 15,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      await act(async () => {
        await result.current.resetConsecutiveDays();
      });

      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalledWith({
        consecutiveDays: 0,
        points: 2, // Points remain
      });
    });
  });

  describe("Days until next point calculation", () => {
    it("should calculate days until next point correctly", async () => {
      const testCases = [
        { consecutiveDays: 0, expected: 6 },
        { consecutiveDays: 1, expected: 5 },
        { consecutiveDays: 3, expected: 3 },
        { consecutiveDays: 5, expected: 1 },
        { consecutiveDays: 6, expected: 6 }, // Just earned point
        { consecutiveDays: 7, expected: 5 },
        { consecutiveDays: 12, expected: 6 }, // Just earned second point
      ];

      for (const { consecutiveDays, expected } of testCases) {
        (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
          points: 0,
          consecutiveDays,
        });

        const { result } = renderHook(() => useColdStreak());

        await waitFor(() => {
          expect(result.current.isLoaded).toBe(true);
        });

        expect(result.current.daysUntilNextPoint).toBe(expected);
      }
    });
  });

  describe("Can restore streak flag", () => {
    it("should be true when points > 0", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 1,
        consecutiveDays: 0,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      expect(result.current.canRestoreStreak).toBe(true);
    });

    it("should be false when points = 0", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 0,
        consecutiveDays: 5,
      });

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      expect(result.current.canRestoreStreak).toBe(false);
    });
  });

  describe("Error handling", () => {
    it("should handle load errors gracefully", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockRejectedValue(
        new Error("Load failed"),
      );

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      // Should initialize with defaults
      expect(result.current.points).toBe(0);
      expect(result.current.consecutiveDays).toBe(0);
    });

    it("should handle save errors gracefully", async () => {
      (coldStreakRepo.loadColdStreakData as jest.Mock).mockResolvedValue({
        points: 0,
        consecutiveDays: 0,
      });
      (coldStreakRepo.saveColdStreakData as jest.Mock).mockRejectedValue(
        new Error("Save failed"),
      );

      const { result } = renderHook(() => useColdStreak());

      await waitFor(() => {
        expect(result.current.isLoaded).toBe(true);
      });

      // Should not throw
      await act(async () => {
        await result.current.recordWorkout();
      });

      // Save was attempted but failed silently
      expect(coldStreakRepo.saveColdStreakData).toHaveBeenCalled();
    });
  });
});
