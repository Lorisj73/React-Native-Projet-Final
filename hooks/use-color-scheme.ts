import { useColorSchemeContext } from "@/context/color-scheme-context";
import { useColorScheme as useNativeColorScheme } from "./use-color-scheme-native";

/**
 * This hook returns the current color scheme.
 * It will return the user's preference if set, otherwise the system preference.
 */
export function useColorScheme() {
  try {
    return useColorSchemeContext();
  } catch {
    // Fallback if provider not mounted yet
    const scheme = useNativeColorScheme();
    return {
      colorScheme: scheme,
      setColorScheme: () => {},
      isSystem: true,
      setIsSystem: () => {},
    };
  }
}
