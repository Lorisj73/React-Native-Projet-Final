import { ImpactFeedbackStyle } from "expo-haptics";
import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View, Switch, TextInput, Pressable } from "react-native";
import { HapticPressable } from "@/components/haptic-pressable";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import { useRestDaySettings, DayOfWeek } from "@/hooks/use-rest-day-settings";
import { useWorkoutSession } from "@/hooks/workout";
import { useExerciseCustomization } from "@/hooks/use-exercise-customization";
import { ExerciseSettingsCard } from "@/components/exercise-settings";

type ThemeOption = {
  id: string;
  label: string;
  icon: string;
};

type OptionCardProps = {
  children: React.ReactNode;
  isSelected: boolean;
  onPress: () => void;
  style?: Record<string, unknown>;
};

const OptionCardMemo = React.memo(function OptionCardImpl({
  children,
  isSelected,
  onPress,
  style,
}: OptionCardProps) {
  const { cardBackground, primary, borderColor, primaryForeground } =
    useSemanticColors();

  return (
    <HapticPressable
      hapticStyle={ImpactFeedbackStyle.Light}
      onPress={onPress}
      style={[
        styles.optionCard,
        {
          backgroundColor: cardBackground,
          borderColor: isSelected ? primary : borderColor,
          borderWidth: isSelected ? 2 : 1,
        },
        style,
      ]}
    >
      {children}
      {isSelected && (
        <View style={[styles.selectedIndicator, { backgroundColor: primary }]}>
          <Text
            style={[
              styles.checkMark,
              {
                color: primaryForeground,
              },
            ]}
          >
            ✓
          </Text>
        </View>
      )}
    </HapticPressable>
  );
});

export default React.memo(function SettingsScreen() {
  const { colorScheme, setColorScheme, isSystem, setIsSystem } =
    useColorScheme();

  // Rest day settings
  const restDaySettings = useRestDaySettings();

  // Exercise customization
  const exerciseCustomization = useExerciseCustomization();
  const [editingExercise, setEditingExercise] = useState<string | null>(null);
  



  // Theme colors using semantic colors
  const { background, textPrimary, cardBackground, borderColor, primary, textSecondary, primaryForeground } = useSemanticColors();

  const themeOptions: ThemeOption[] = [
    {
      id: "system",
      label: "Système",
      icon: "⚙️",
    },
    {
      id: "light",
      label: "Clair",
      icon: "☀️",
    },
    {
      id: "dark",
      label: "Sombre",
      icon: "🌙",
    },
  ];

  const handleThemeChange = useCallback(
    (themeId: string) => {
      if (themeId === "system") {
        setIsSystem(true);
      } else {
        setIsSystem(false);
        setColorScheme(themeId as "light" | "dark");
      }
    },
    [setIsSystem, setColorScheme]
  );

  const getCurrentThemeId = useCallback(() => {
    if (isSystem) {
      return "system";
    }
    return colorScheme;
  }, [isSystem, colorScheme]);

  // Notifications removed on Android due to issues

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={[styles.container, { backgroundColor: background }]}
    >
      <View style={styles.content}>
        {/* Theme Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textPrimary }]}>
            Apparence
          </Text>
          <View style={styles.optionsGrid}>
            {themeOptions.map((option) => (
              <OptionCardMemo
                isSelected={getCurrentThemeId() === option.id}
                key={option.id}
                onPress={() => handleThemeChange(option.id)}
                style={styles.themeCard}
              >
                <Text style={styles.optionIcon}>{option.icon}</Text>
                <Text style={[styles.optionLabel, { color: textPrimary }]}>
                  {option.label}
                </Text>
              </OptionCardMemo>
            ))}
          </View>
        </View>

        

        {/* Rest Day Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textPrimary }]}>
            Jour de repos
          </Text>
          <Text style={[styles.sectionDescription, { color: textSecondary }]}>
            Choisissez un jour où ne pas s'entraîner ne cassera pas votre série.
          </Text>

          {/* Enable/Disable Rest Day */}
          <View style={[styles.settingRow, { backgroundColor: cardBackground, borderColor }]}>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: textPrimary }]}>
                Activer le jour de repos
              </Text>
              <Text style={[styles.settingSubtitle, { color: textSecondary }]}>
                {restDaySettings.settings.isEnabled && restDaySettings.getRestDayName()
                  ? `Jour de repos: ${restDaySettings.getRestDayName()}`
                  : "Aucun jour de repos défini"}
              </Text>
            </View>
            <Switch
              value={restDaySettings.settings.isEnabled}
              onValueChange={restDaySettings.toggleRestDay}
              trackColor={{ false: borderColor, true: primary }}
              thumbColor="#ffffff"
            />
          </View>

          {/* Day Selection */}
          {restDaySettings.settings.isEnabled && (
            <View style={styles.daysGrid}>
              {restDaySettings.DAYS_OF_WEEK.map((day) => (
                <OptionCardMemo
                  key={day.id}
                  isSelected={restDaySettings.settings.restDay === day.id}
                  onPress={() => restDaySettings.setRestDay(day.id)}
                  style={styles.dayCard}
                >
                  <Text style={[styles.dayShortName, { color: textPrimary }]}>
                    {day.shortName}
                  </Text>
                  <Text style={[styles.dayName, { color: textSecondary }]}>
                    {day.name}
                  </Text>
                </OptionCardMemo>
              ))}
            </View>
          )}
        </View>

        {/* Exercise Customization Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: textPrimary }]}>
            Paramètres des exercices
          </Text>
          <Text style={[styles.sectionDescription, { color: textSecondary }]}>
            Personnalisez les noms des exercices, le mode, les séries, le temps et les périodes de repos
          </Text>

          <View style={styles.exercisesList}>
            {exerciseCustomization.getExercisesWithCustomizations().map((exerciseData) => (
              <ExerciseSettingsCard
                key={exerciseData.original.name}
                exercise={exerciseData.effective}
                displayName={exerciseData.displayName}
                isNameCustomized={exerciseData.isNameCustomized}
                isSettingsCustomized={exerciseData.isSettingsCustomized}
                onNameChange={(name) => exerciseCustomization.setCustomName(exerciseData.original.name, name)}
                onModeChange={(mode) => exerciseCustomization.setExerciseMode(exerciseData.original.name, mode)}
                onSetsChange={(sets) => exerciseCustomization.setSets(exerciseData.original.name, sets)}
                onRepetitionsPerSetChange={(reps) => exerciseCustomization.setRepetitionsPerSet(exerciseData.original.name, reps)}
                onTimePerSetChange={(time) => exerciseCustomization.setTimePerSet(exerciseData.original.name, time)}
                onStandardRestChange={(rest) => exerciseCustomization.setStandardRest(exerciseData.original.name, rest)}
                onLongRestChange={(rest) => exerciseCustomization.setLongRest(exerciseData.original.name, rest)}
                onResetName={() => exerciseCustomization.resetExerciseName(exerciseData.original.name)}
                onResetSettings={() => exerciseCustomization.resetExerciseSettings(exerciseData.original.name)}
                onResetAll={() => exerciseCustomization.resetExercise(exerciseData.original.name)}
              />
            ))}
          </View>

          {/* Add Exercise Button */}
          <HapticPressable
            hapticStyle={ImpactFeedbackStyle.Light}
            onPress={() => {
              // TODO: Implement modal to add custom exercises
              alert('Fonctionnalité à venir : Ajouter des exercices personnalisés');
            }}
            style={[styles.addExerciseButton, { backgroundColor: primary, borderColor: primary }]}
          >
            <Text style={[styles.addExerciseText, { color: primaryForeground }]}>
              + Ajouter un exercice
            </Text>
          </HapticPressable>

          {/* Global Reset */}
          <HapticPressable
            hapticStyle={ImpactFeedbackStyle.Medium}
            onPress={exerciseCustomization.resetAllCustomizations}
            style={[styles.globalResetButton, { backgroundColor: cardBackground, borderColor }]}
          >
            <Text style={[styles.globalResetText, { color: textSecondary }]}>
              Réinitialiser toutes les personnalisations
            </Text>
          </HapticPressable>
        </View>

        <View style={styles.bottomPadding} />
      </View>
      
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 50,
  },

  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 15,
    marginBottom: 16,
    lineHeight: 20,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  settingSubtitle: {
    fontSize: 14,
    lineHeight: 18,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dayCard: {
    flex: 0,
    minWidth: 80,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  dayShortName: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  dayName: {
    fontSize: 12,
    textAlign: 'center',
  },
  exercisesList: {
    gap: 12,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  exerciseContent: {
    flex: 1,
    gap: 4,
  },
  exerciseOriginal: {
    fontSize: 12,
    fontWeight: '500',
  },
  exerciseDisplay: {
    fontSize: 16,
    fontWeight: '600',
  },
  exerciseInput: {
    fontSize: 16,
    fontWeight: '600',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 40,
  },
  resetButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  globalResetButton: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  globalResetText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  timeButtonText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  warningBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 8,
  },
  warningText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 18,
  },
  optionsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  optionCard: {
    borderRadius: 16,
    padding: 16,
    position: "relative",
    borderWidth: 1,
  },
  themeCard: {
    flex: 1,
    alignItems: "center",
    minHeight: 100,
    marginHorizontal: 4,
  },

  optionIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },

  selectedIndicator: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  checkMark: {
    color: "white",
    fontSize: 12,
    fontWeight: "bold",
  },
  addExerciseButton: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    borderWidth: 2,
  },
  addExerciseText: {
    fontSize: 16,
    fontWeight: '700',
  },
  bottomPadding: {
    height: 50,
  },
});
