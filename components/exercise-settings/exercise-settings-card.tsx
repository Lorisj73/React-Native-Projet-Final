import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, Switch } from 'react-native';
import { useSemanticColors } from '@/hooks/use-semantic-colors';
import { WorkoutExercise, ExerciseMode } from '@/hooks/workout/types';
import { HapticPressable } from '@/components/haptic-pressable';
import { ImpactFeedbackStyle } from 'expo-haptics';

interface ExerciseSettingsCardProps {
  exercise: WorkoutExercise;
  displayName: string;
  isNameCustomized: boolean;
  isSettingsCustomized: boolean;
  onNameChange: (name: string) => void;
  onModeChange: (mode: ExerciseMode) => void;
  onSetsChange: (sets: number) => void;
  onRepetitionsPerSetChange: (reps: number) => void;
  onTimePerSetChange: (time: number) => void;
  onStandardRestChange: (rest: number) => void;
  onLongRestChange: (rest: number) => void;
  onResetName: () => void;
  onResetSettings: () => void;
  onResetAll: () => void;
}

export function ExerciseSettingsCard({
  exercise,
  displayName,
  isNameCustomized,
  isSettingsCustomized,
  onNameChange,
  onModeChange,
  onSetsChange,
  onRepetitionsPerSetChange,
  onTimePerSetChange,
  onStandardRestChange,
  onLongRestChange,
  onResetName,
  onResetSettings,
  onResetAll,
}: ExerciseSettingsCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState(displayName);

  const {
    cardBackground,
    textPrimary,
    textSecondary,
    borderColor,
    primary,
    primaryForeground,
    muted,
    destructive,
  } = useSemanticColors();

  const handleNameSubmit = useCallback(() => {
    onNameChange(tempName);
    setEditingName(false);
  }, [tempName, onNameChange]);

  const handleNameCancel = useCallback(() => {
    setTempName(displayName);
    setEditingName(false);
  }, [displayName]);

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  };

  return (
    <View style={[styles.card, { backgroundColor: cardBackground, borderColor }]}>
      {/* Header */}
      <Pressable
        onPress={() => setIsExpanded(!isExpanded)}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          {editingName ? (
            <View style={styles.nameInputRow}>
              <TextInput
                style={[styles.nameInput, { color: textPrimary, borderColor }]}
                value={tempName}
                onChangeText={setTempName}
                onSubmitEditing={handleNameSubmit}
                onBlur={handleNameCancel}
                autoFocus
                placeholder={exercise.name}
                placeholderTextColor={textSecondary}
              />
              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={handleNameSubmit}
                style={[styles.actionButton, { backgroundColor: primary }]}
              >
                <Text style={[styles.actionButtonText, { color: primaryForeground }]}>
                  ✓
                </Text>
              </HapticPressable>
            </View>
          ) : (
            <View style={styles.titleRow}>
              <Pressable
                onPress={() => {
                  setTempName(displayName);
                  setEditingName(true);
                }}
                style={styles.displayNameRow}
              >
                <Text style={[styles.displayName, { color: textPrimary }]}>
                  {displayName}
                </Text>
                <Text style={[styles.editHint, { color: textSecondary }]}>
                  Appuyez pour modifier
                </Text>
              </Pressable>
              {(isNameCustomized || isSettingsCustomized) && (
                <View style={[styles.customBadge, { backgroundColor: primary }]}>
                  <Text style={[styles.customBadgeText, { color: primaryForeground }]}>
                    Personnalisé
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Summary when collapsed */}
          {!isExpanded && (
            <View style={styles.summary}>
              <Text style={[styles.summaryText, { color: textSecondary }]}>
                {exercise.mode === 'time' && exercise.timePerSet
                  ? `${exercise.sets} séries × ${formatTime(exercise.timePerSet)}`
                  : exercise.mode === 'repetition' && exercise.repetitionsPerSet
                    ? `${exercise.sets} séries × ${exercise.repetitionsPerSet} reps`
                    : `${exercise.sets} séries`
                } • Repos: {formatTime(exercise.standardRestSeconds)}/{formatTime(exercise.longRestSeconds)}
              </Text>
            </View>
          )}
        </View>

        <Text style={[styles.expandIcon, { color: textSecondary }]}>
          {isExpanded ? '▼' : '▶'}
        </Text>
      </Pressable>

      {/* Expanded Settings */}
      {isExpanded && (
        <View style={styles.settings}>
          {/* Mode Selection */}
          <View style={styles.settingGroup}>
            <Text style={[styles.settingLabel, { color: textPrimary }]}>
              Mode d'exercice
            </Text>
            <View style={styles.modeButtons}>
              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => onModeChange('repetition')}
                style={[
                  styles.modeButton,
                  { borderColor },
                  exercise.mode === 'repetition' && { backgroundColor: primary, borderColor: primary }
                ]}
              >
                <Text style={[
                  styles.modeButtonText,
                  { color: textPrimary },
                  exercise.mode === 'repetition' && { color: primaryForeground }
                ]}>
                  🔢 Répétition
                </Text>
              </HapticPressable>

              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => onModeChange('time')}
                style={[
                  styles.modeButton,
                  { borderColor },
                  exercise.mode === 'time' && { backgroundColor: primary, borderColor: primary }
                ]}
              >
                <Text style={[
                  styles.modeButtonText,
                  { color: textPrimary },
                  exercise.mode === 'time' && { color: primaryForeground }
                ]}>
                  ⏱️ Temps
                </Text>
              </HapticPressable>
            </View>
          </View>

          {/* Sets */}
          <View style={styles.settingGroup}>
            <Text style={[styles.settingLabel, { color: textPrimary }]}>
              Nombre de séries
            </Text>
            <View style={styles.numberInput}>
              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.sets > 1 && onSetsChange(exercise.sets - 1)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.sets <= 1}
              >
                <Text style={[styles.numberButtonText, { color: exercise.sets <= 1 ? textSecondary : textPrimary }]}>
                  −
                </Text>
              </HapticPressable>

              <View style={[styles.numberDisplay, { backgroundColor: muted }]}>
                <Text style={[styles.numberText, { color: textPrimary }]}>
                  {exercise.sets}
                </Text>
              </View>

              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.sets < 10 && onSetsChange(exercise.sets + 1)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.sets >= 10}
              >
                <Text style={[styles.numberButtonText, { color: exercise.sets >= 10 ? textSecondary : textPrimary }]}>
                  +
                </Text>
              </HapticPressable>
            </View>
          </View>

          {/* Repetitions per Set (for repetition mode) */}
          {exercise.mode === 'repetition' && (
            <View style={styles.settingGroup}>
              <Text style={[styles.settingLabel, { color: textPrimary }]}>
                Nombre de répétitions
              </Text>
              <View style={styles.numberInput}>
                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={() => (exercise.repetitionsPerSet || 10) > 1 && onRepetitionsPerSetChange((exercise.repetitionsPerSet || 10) - 1)}
                  style={[styles.numberButton, { borderColor }]}
                  disabled={(exercise.repetitionsPerSet || 10) <= 1}
                >
                  <Text style={[styles.numberButtonText, { color: (exercise.repetitionsPerSet || 10) <= 1 ? textSecondary : textPrimary }]}>
                    −
                  </Text>
                </HapticPressable>

                <View style={[styles.numberDisplay, { backgroundColor: muted }]}>
                  <Text style={[styles.numberText, { color: textPrimary }]}>
                    {exercise.repetitionsPerSet || 10}
                  </Text>
                </View>

                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={() => (exercise.repetitionsPerSet || 10) < 100 && onRepetitionsPerSetChange((exercise.repetitionsPerSet || 10) + 1)}
                  style={[styles.numberButton, { borderColor }]}
                  disabled={(exercise.repetitionsPerSet || 10) >= 100}
                >
                  <Text style={[styles.numberButtonText, { color: (exercise.repetitionsPerSet || 10) >= 100 ? textSecondary : textPrimary }]}>
                    +
                  </Text>
                </HapticPressable>
              </View>
            </View>
          )}

          {/* Time per Set (for time mode) */}
          {exercise.mode === 'time' && (
            <View style={styles.settingGroup}>
              <Text style={[styles.settingLabel, { color: textPrimary }]}>
                Temps par série
              </Text>
              <View style={styles.numberInput}>
                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={() => (exercise.timePerSet || 30) > 10 && onTimePerSetChange((exercise.timePerSet || 30) - 5)}
                  style={[styles.numberButton, { borderColor }]}
                  disabled={(exercise.timePerSet || 30) <= 10}
                >
                  <Text style={[styles.numberButtonText, { color: (exercise.timePerSet || 30) <= 10 ? textSecondary : textPrimary }]}>
                    −5s
                  </Text>
                </HapticPressable>

                <View style={[styles.numberDisplay, { backgroundColor: muted }]}>
                  <Text style={[styles.numberText, { color: textPrimary }]}>
                    {formatTime(exercise.timePerSet || 30)}
                  </Text>
                </View>

                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={() => (exercise.timePerSet || 30) < 300 && onTimePerSetChange((exercise.timePerSet || 30) + 5)}
                  style={[styles.numberButton, { borderColor }]}
                  disabled={(exercise.timePerSet || 30) >= 300}
                >
                  <Text style={[styles.numberButtonText, { color: (exercise.timePerSet || 30) >= 300 ? textSecondary : textPrimary }]}>
                    +5s
                  </Text>
                </HapticPressable>
              </View>
            </View>
          )}

          {/* Standard Rest */}
          <View style={styles.settingGroup}>
            <Text style={[styles.settingLabel, { color: textPrimary }]}>
              Repos entre les séries
            </Text>
            <View style={styles.numberInput}>
              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.standardRestSeconds > 0 && onStandardRestChange(exercise.standardRestSeconds - 15)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.standardRestSeconds <= 0}
              >
                <Text style={[styles.numberButtonText, { color: exercise.standardRestSeconds <= 0 ? textSecondary : textPrimary }]}>
                  −15s
                </Text>
              </HapticPressable>

              <View style={[styles.numberDisplay, { backgroundColor: muted }]}>
                <Text style={[styles.numberText, { color: textPrimary }]}>
                  {formatTime(exercise.standardRestSeconds)}
                </Text>
              </View>

              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.standardRestSeconds < 300 && onStandardRestChange(exercise.standardRestSeconds + 15)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.standardRestSeconds >= 300}
              >
                <Text style={[styles.numberButtonText, { color: exercise.standardRestSeconds >= 300 ? textSecondary : textPrimary }]}>
                  +15s
                </Text>
              </HapticPressable>
            </View>
          </View>

          {/* Long Rest */}
          <View style={styles.settingGroup}>
            <Text style={[styles.settingLabel, { color: textPrimary }]}>
              Repos entre les exercices
            </Text>
            <View style={styles.numberInput}>
              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.longRestSeconds > 0 && onLongRestChange(exercise.longRestSeconds - 30)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.longRestSeconds <= 0}
              >
                <Text style={[styles.numberButtonText, { color: exercise.longRestSeconds <= 0 ? textSecondary : textPrimary }]}>
                  −30s
                </Text>
              </HapticPressable>

              <View style={[styles.numberDisplay, { backgroundColor: muted }]}>
                <Text style={[styles.numberText, { color: textPrimary }]}>
                  {formatTime(exercise.longRestSeconds)}
                </Text>
              </View>

              <HapticPressable
                hapticStyle={ImpactFeedbackStyle.Light}
                onPress={() => exercise.longRestSeconds < 600 && onLongRestChange(exercise.longRestSeconds + 30)}
                style={[styles.numberButton, { borderColor }]}
                disabled={exercise.longRestSeconds >= 600}
              >
                <Text style={[styles.numberButtonText, { color: exercise.longRestSeconds >= 600 ? textSecondary : textPrimary }]}>
                  +30s
                </Text>
              </HapticPressable>
            </View>
          </View>

          {/* Reset Actions */}
          {(isNameCustomized || isSettingsCustomized) && (
            <View style={styles.resetActions}>
              {isNameCustomized && (
                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={onResetName}
                  style={[styles.resetButton, { borderColor }]}
                >
                  <Text style={[styles.resetButtonText, { color: textSecondary }]}>
                    Réinitialiser le nom
                  </Text>
                </HapticPressable>
              )}

              {isSettingsCustomized && (
                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={onResetSettings}
                  style={[styles.resetButton, { borderColor }]}
                >
                  <Text style={[styles.resetButtonText, { color: textSecondary }]}>
                    Réinitialiser les paramètres
                  </Text>
                </HapticPressable>
              )}

              {(isNameCustomized || isSettingsCustomized) && (
                <HapticPressable
                  hapticStyle={ImpactFeedbackStyle.Light}
                  onPress={onResetAll}
                  style={[styles.resetButton, styles.resetAllButton, { backgroundColor: destructive, borderColor: destructive }]}
                >
                  <Text style={[styles.resetButtonText, { color: primaryForeground }]}>
                    Tout réinitialiser
                  </Text>
                </HapticPressable>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerContent: {
    flex: 1,
    marginRight: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  customBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  customBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  nameInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  nameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  displayNameRow: {
    flex: 1,
    marginBottom: 8,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  editHint: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  summary: {
    marginTop: 4,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 16,
  },
  expandIcon: {
    fontSize: 14,
    fontWeight: '600',
  },
  settings: {
    padding: 16,
    paddingTop: 0,
    gap: 20,
  },
  settingGroup: {
    gap: 8,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  numberInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  numberButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    minWidth: 60,
    alignItems: 'center',
  },
  numberButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  numberDisplay: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  numberText: {
    fontSize: 16,
    fontWeight: '700',
  },
  resetActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  resetButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  resetAllButton: {
    borderWidth: 0,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
