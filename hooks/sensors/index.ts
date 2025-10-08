/**
 * Barrel exports for sensor-related hooks.
 * This keeps import sites clean:
 * import { useMotionDetection } from "@/hooks/sensors";
 */

export { useMotionDetection } from "./use-motion-detection";
export { useAntiCheat } from "./use-anti-cheat";

export type {
  MotionDetectionConfig,
  MotionState,
} from "./use-motion-detection";

export type {
  CheatEvent,
  AntiCheatState,
} from "./use-anti-cheat";
