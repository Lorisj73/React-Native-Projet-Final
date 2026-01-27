import { useColorScheme } from '@/hooks/use-color-scheme';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { ThemedText } from './themed-text';

export interface CheatPopupProps {
  visible: boolean;
  cheatType: 'motion' | 'app_background';
  canUseFreeze: boolean;
  onUseFreeze: () => void;
  onResetStreak: () => void;
  onClose: () => void;
}

/**
 * Cheat detection popup that pauses the workout
 * User can choose to use freeze point or reset streak
 */
export function CheatPopup({
  visible,
  cheatType,
  canUseFreeze,
  onUseFreeze,
  onResetStreak,
  onClose,
}: CheatPopupProps) {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  const colors = {
    overlay: 'rgba(0, 0, 0, 0.7)',
    background: scheme === 'dark' ? '#1a1a1a' : '#ffffff',
    border: scheme === 'dark' ? '#333333' : '#e5e7eb',
    text: scheme === 'dark' ? '#ffffff' : '#000000',
    textMuted: scheme === 'dark' ? '#9ca3af' : '#6b7280',
    danger: '#ef4444',
    freeze: '#3b82f6',
  };

  const cheatMessage = cheatType === 'motion'
    ? 'Mouvement du téléphone détecté!'
    : 'Application mise en arrière-plan!';

  const handleUseFreeze = () => {
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Medium);
    }
    onUseFreeze();
    onClose();
  };

  const handleResetStreak = () => {
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Heavy);
    }
    onResetStreak();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.popup, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {/* Header */}
          <View style={styles.header}>
            <ThemedText style={[styles.title, { color: colors.danger }]}>
              ⚠️ Cheat
            </ThemedText>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            {canUseFreeze && (
              <Pressable
                onPress={handleUseFreeze}
                style={[styles.button, { backgroundColor: colors.freeze }]}
              >
                <ThemedText style={styles.buttonLabel}>❄️ Geler</ThemedText>
              </Pressable>
            )}

            <Pressable
              onPress={handleResetStreak}
              style={[styles.button, { backgroundColor: colors.danger }]}
            >
              <ThemedText style={styles.buttonLabel}>💥 Réinitialiser</ThemedText>
            </Pressable>
          </View>


        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  popup: {
    width: '100%',
    maxWidth: 280,
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    gap: 16,
  },
  header: {
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  actions: {
    gap: 8,
  },
  button: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
});
