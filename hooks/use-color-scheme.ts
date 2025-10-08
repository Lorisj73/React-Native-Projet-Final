import { useColorSchemeContext } from "@/context/color-scheme-context";

/**
 * This hook returns the current color scheme.
 * It will return the user's preference if set, otherwise the system preference.
 */
export function useColorScheme() {
  return useColorSchemeContext();
}
