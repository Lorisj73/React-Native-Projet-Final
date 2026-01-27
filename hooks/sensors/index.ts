/**
 * Barrel exports for sensor-related hooks.
 * This keeps import sites clean:
 * import { useMotionDetection } from "@/hooks/sensors";
 */

export { useAntiCheat } from "./use-anti-cheat";
export { useMotionDetection } from "./use-motion-detection";
export { useRepDetection } from "./use-rep-detection";

export type {
    MotionDetectionConfig,
    MotionState
} from "./use-motion-detection";

export type { AntiCheatState, CheatEvent } from "./use-anti-cheat";

export type {
    RepDetectionConfig,
    RepDetectionState
} from "./use-rep-detection";

