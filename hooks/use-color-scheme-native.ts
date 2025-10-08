import { useColorScheme as useRNColorScheme } from "react-native";

/**
 * Native color scheme hook wrapper to avoid barrel re-export pattern.
 * Returns the current system color scheme or 'light' as a safe fallback.
 */
export function useColorScheme() {
  return useRNColorScheme() ?? "light";
}
