/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useMemo } from "react";
import { Colors } from "@/constants/colors";
import { useColorScheme } from "@/hooks/use-color-scheme";

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark
) {
  const { colorScheme } = useColorScheme();
  const scheme: "light" | "dark" = colorScheme === "dark" ? "dark" : "light";

  return useMemo(() => {
    const colorFromProps = props[scheme];
    if (colorFromProps) {
      return colorFromProps;
    }
    return Colors[scheme][colorName];
  }, [scheme, props, colorName]);
}
