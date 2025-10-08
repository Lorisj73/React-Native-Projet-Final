import { StyleSheet, View } from 'react-native';
import { ThemedText } from './themed-text';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface ColdStreakDisplayProps {
  points: number;
  daysUntilNext: number;
}

/**
 * Minimalist cold streak display showing only essential numbers
 */
export function ColdStreakDisplay({
  points,
  daysUntilNext,
}: ColdStreakDisplayProps) {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  const colors = {
    frost: scheme === 'dark' ? '#3b82f6' : '#2563eb',
    text: scheme === 'dark' ? '#ffffff' : '#000000',
    textMuted: scheme === 'dark' ? '#9ca3af' : '#6b7280',
  };

  return (
    <View style={styles.container}>
      <ThemedText style={[styles.frostEmoji, { color: colors.frost }]}>❄️</ThemedText>
      <ThemedText style={[styles.pointsText, { color: colors.text }]}>{points}</ThemedText>
      <ThemedText style={[styles.progressText, { color: colors.textMuted }]}>
        {6 - daysUntilNext}/6
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  frostEmoji: {
    fontSize: 14,
  },
  pointsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressText: {
    fontSize: 10,
    fontWeight: '500',
  },
});
