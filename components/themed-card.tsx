import { StyleSheet, View, type ViewProps } from "react-native";
import { useSemanticColors } from "../hooks/use-semantic-colors";

export interface ThemedCardProps extends ViewProps {
  variant?: "default" | "secondary" | "muted";
  withBorder?: boolean;
}

/**
 * A themed card component that uses the design system colors.
 * This demonstrates the clean approach to theming.
 */
export function ThemedCard({
  children,
  style,
  variant = "default",
  withBorder = true,
  ...props
}: ThemedCardProps) {
  const { cardBackground, background, muted, borderColor } =
    useSemanticColors();

  const getBackgroundColor = () => {
    switch (variant) {
      case "secondary":
        return background;
      case "muted":
        return muted;
      default:
        return cardBackground;
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: withBorder ? borderColor : "transparent",
          borderWidth: withBorder ? 1 : 0,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 8,
    padding: 16,
    marginVertical: 4,
  },
});
