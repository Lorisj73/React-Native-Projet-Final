import { StyleSheet, Text, type TextProps } from "react-native";

import type { Colors } from "@/constants/colors";
import { useThemeColor } from "@/hooks/use-theme-color";

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?:
    | "default"
    | "title"
    | "defaultSemiBold"
    | "subtitle"
    | "link"
    | "muted"
    | "large"
    | "small";
  variant?:
    | "default"
    | "destructive"
    | "success"
    | "warning"
    | "info"
    | "muted";
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = "default",
  variant = "default",
  ...rest
}: ThemedTextProps) {
  // Determine color based on variant
  let colorKey: keyof typeof Colors.light & keyof typeof Colors.dark =
    "foreground";

  switch (variant) {
    case "destructive":
      colorKey = "destructive";
      break;
    case "success":
      colorKey = "success";
      break;
    case "warning":
      colorKey = "warning";
      break;
    case "info":
      colorKey = "info";
      break;
    case "muted":
      colorKey = "mutedForeground";
      break;
    default:
      colorKey = "foreground";
  }

  const color = useThemeColor({ light: lightColor, dark: darkColor }, colorKey);

  return (
    <Text
      style={[
        { color },
        type === "default" ? styles.default : undefined,
        type === "title" ? styles.title : undefined,
        type === "defaultSemiBold" ? styles.defaultSemiBold : undefined,
        type === "subtitle" ? styles.subtitle : undefined,
        type === "link" ? styles.link : undefined,
        type === "muted" ? styles.muted : undefined,
        type === "large" ? styles.large : undefined,
        type === "small" ? styles.small : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 24,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  link: {
    lineHeight: 30,
    fontSize: 16,
    color: "#0a7ea4",
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
  },
  large: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: "600",
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
  },
});
