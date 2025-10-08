import { useMemo } from "react";
import { Colors } from "@/constants/colors";
import { useColorScheme } from "./use-color-scheme";

/**
 * A hook that provides semantic color values for common use cases.
 * This makes it easier to use the design system colors throughout the app.
 * Optimized with memoization for fast theme switching.
 */
export function useSemanticColors() {
  const { colorScheme } = useColorScheme();

  return useMemo(() => {
    const scheme = colorScheme === "dark" ? "dark" : "light";
    const colors = Colors[scheme];

    return {
      // State colors
      success: colors.success,
      successForeground: colors.successForeground,
      destructive: colors.destructive,
      destructiveForeground: colors.destructiveForeground,
      warning: colors.warning,
      warningForeground: colors.warningForeground,
      info: colors.info,
      infoForeground: colors.infoForeground,

      // Component colors
      cardBackground: colors.card,
      cardForeground: colors.cardForeground,
      borderColor: colors.border,
      borderSecondary: colors.borderSecondary,
      inputBackground: colors.input,
      inputForeground: colors.inputForeground,

      // Text colors
      textPrimary: colors.foreground,
      textSecondary: colors.mutedForeground,
      textMuted: colors.mutedForeground,

      // Surface colors
      background: colors.background,
      foreground: colors.foreground,
      muted: colors.muted,
      accent: colors.accent,
      secondary: colors.secondary,

      // Interactive colors
      primary: colors.primary,
      primaryForeground: colors.primaryForeground,
      ring: colors.ring,
    };
  }, [colorScheme]);
}
