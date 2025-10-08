import { ImpactFeedbackStyle, impactAsync } from "expo-haptics";
import type React from "react";
import { Pressable, type PressableProps } from "react-native";

interface HapticPressableProps extends PressableProps {
  hapticStyle?: ImpactFeedbackStyle;
  children: React.ReactNode;
}

export function HapticPressable({
  hapticStyle = ImpactFeedbackStyle.Light,
  onPressIn,
  ...props
}: HapticPressableProps) {
  return (
    <Pressable
      {...props}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === "ios") {
          // Add haptic feedback when pressing down
          impactAsync(hapticStyle);
        }
        onPressIn?.(ev);
      }}
    />
  );
}
