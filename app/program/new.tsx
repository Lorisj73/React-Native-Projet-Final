import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useExerciseCustomization } from "@/hooks/use-exercise-customization";
import { useRestDaySettings } from "@/hooks/use-rest-day-settings";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
    addExerciseToSession,
    createSession,
    getAllExercises,
} from "@/services/database";
import { zodResolver } from "@hookform/resolvers/zod";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { z } from "zod";

type ExerciseConfig = {
  exerciseName: string;
  type: "standard" | "amrap" | "hiit" | "emom";
  // AMRAP specific
  amrapTimeLimit?: number;
  // HIIT specific
  hiitWorkSeconds?: number;
  hiitRestSeconds?: number;
  hiitRounds?: number;
  // EMOM specific
  emomIntervalSeconds?: number;
  emomRounds?: number;
};

const SESSION_TYPES = [
  { value: "standard", label: "Standard", description: "Sets classiques" },
  { value: "amrap", label: "AMRAP", description: "Max de rounds" },
  { value: "hiit", label: "HIIT", description: "Intervalles" },
  { value: "emom", label: "EMOM", description: "Chaque minute" },
] as const;

const programSchema = z.object({
  name: z
    .string()
    .min(3, "Le nom doit contenir au moins 3 caractères")
    .max(50, "Le nom est trop long"),
  description: z.string().max(200, "La description est trop longue").optional(),
  selectedExercises: z
    .array(z.string())
    .min(1, "Sélectionnez au moins un exercice"),
  scheduledDate: z.string().optional(),
  scheduledTime: z.string().optional(),
  recurrence: z.string().optional(),
});

type ProgramFormData = z.infer<typeof programSchema>;

export default function NewProgramScreen() {
  const colors = useSemanticColors();
  const { getExercisesWithCustomizations, isLoaded } =
    useExerciseCustomization();
  const restDaySettings = useRestDaySettings();
  const [selectedExercises, setSelectedExercises] = useState<Set<string>>(
    new Set(),
  );
  const [exerciseConfigs, setExerciseConfigs] = useState<
    Map<string, ExerciseConfig>
  >(new Map());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState<Date>(new Date());

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
  } = useForm<ProgramFormData>({
    resolver: zodResolver(programSchema),
    defaultValues: {
      name: "",
      description: "",
      selectedExercises: [],
      scheduledDate: "",
      scheduledTime: "",
      recurrence: "none",
    },
  });

  // Fonction pour convertir la récurrence en numéro de jour de la semaine
  const getDayOfWeekFromRecurrence = (recurrence: string): number | null => {
    const dayMap: Record<string, number> = {
      sunday: 0,
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
    };
    return dayMap[recurrence] ?? null;
  };

  const toggleExercise = useCallback(
    (exerciseName: string) => {
      setSelectedExercises((prev) => {
        const newSet = new Set(prev);
        if (newSet.has(exerciseName)) {
          newSet.delete(exerciseName);
          setExerciseConfigs((configs) => {
            const newConfigs = new Map(configs);
            newConfigs.delete(exerciseName);
            return newConfigs;
          });
        } else {
          newSet.add(exerciseName);
          setExerciseConfigs((configs) => {
            const newConfigs = new Map(configs);
            newConfigs.set(exerciseName, {
              exerciseName,
              type: "standard",
            });
            return newConfigs;
          });
        }
        setValue("selectedExercises", Array.from(newSet));
        return newSet;
      });
    },
    [setValue],
  );

  const updateExerciseConfig = useCallback(
    (exerciseName: string, updates: Partial<ExerciseConfig>) => {
      setExerciseConfigs((configs) => {
        const newConfigs = new Map(configs);
        const current = newConfigs.get(exerciseName) || {
          exerciseName,
          type: "standard",
        };
        newConfigs.set(exerciseName, { ...current, ...updates });
        return newConfigs;
      });
    },
    [],
  );

  const onSubmit = useCallback(
    async (data: ProgramFormData) => {
      try {
        // Determine session type based on exercises
        const exerciseTypes = Array.from(selectedExercises).map(
          (name) => exerciseConfigs.get(name)?.type || "standard",
        );
        const allSameType = exerciseTypes.every((t) => t === exerciseTypes[0]);
        const sessionType = allSameType ? exerciseTypes[0] : "standard";

        // Créer la séance avec les informations de planification
        const sessionId = await createSession({
          name: data.name,
          type: sessionType,
          scheduled_date: data.scheduledDate || undefined,
          scheduled_time: data.scheduledTime || undefined,
          recurrence: data.recurrence || undefined,
          is_template: false,
        });

        // Récupérer tous les exercices de la DB pour obtenir les IDs
        const allExercises = await getAllExercises();
        const exerciseMap = new Map(allExercises.map((ex) => [ex.name, ex]));

        // Ajouter les exercices sélectionnés à la séance
        const selectedExercisesData = getExercisesWithCustomizations()
          .filter(({ original }) =>
            data.selectedExercises.includes(original.name),
          )
          .map(({ effective }) => effective);

        for (let i = 0; i < selectedExercisesData.length; i++) {
          const exercise = selectedExercisesData[i];
          const dbExercise = exerciseMap.get(exercise.name);
          const config = exerciseConfigs.get(exercise.name);

          if (dbExercise && config) {
            await addExerciseToSession({
              session_id: sessionId,
              exercise_id: dbExercise.id,
              order_index: i,
              sets: exercise.sets,
              time_per_set:
                exercise.mode === "time" ? exercise.timePerSet : undefined,
              rest_seconds: exercise.standardRestSeconds,
              long_rest_seconds: exercise.longRestSeconds,
              exercise_type: config.type,
              exercise_config: JSON.stringify({
                amrapTimeLimit: config.amrapTimeLimit,
                hiitWorkSeconds: config.hiitWorkSeconds,
                hiitRestSeconds: config.hiitRestSeconds,
                hiitRounds: config.hiitRounds,
                emomIntervalSeconds: config.emomIntervalSeconds,
                emomRounds: config.emomRounds,
              }),
            });
          }
        }

        router.back();
      } catch (error) {
        console.error("Failed to create session:", error);
      }
    },
    [getExercisesWithCustomizations, selectedExercises, exerciseConfigs],
  );

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ThemedText>← Retour</ThemedText>
        </Pressable>
        <ThemedText type="title">Nouvelle Séance</ThemedText>
      </View>

      <ScrollView
        style={styles.form}
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Nom de la séance *
          </ThemedText>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: errors.name
                      ? colors.destructive
                      : colors.borderColor,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Ex: Séance Full Body"
                placeholderTextColor={colors.textSecondary}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />
          {errors.name && (
            <ThemedText style={[styles.error, { color: colors.destructive }]}>
              {errors.name.message}
            </ThemedText>
          )}
        </View>

        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Description
          </ThemedText>
          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[
                  styles.input,
                  styles.textArea,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: errors.description
                      ? colors.destructive
                      : colors.borderColor,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Description optionnelle de la séance"
                placeholderTextColor={colors.textSecondary}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            )}
          />
          {errors.description && (
            <ThemedText style={[styles.error, { color: colors.destructive }]}>
              {errors.description.message}
            </ThemedText>
          )}
        </View>

        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Exercices disponibles *
          </ThemedText>
          <ThemedText
            type="small"
            style={[styles.hint, { color: colors.textSecondary }]}
          >
            Sélectionnez les exercices à inclure dans cette séance (configurés
            dans les paramètres)
          </ThemedText>

          {!isLoaded ? (
            <ThemedText type="small" style={{ color: colors.textSecondary }}>
              Chargement des exercices...
            </ThemedText>
          ) : (
            <View style={styles.exerciseList}>
              {getExercisesWithCustomizations().map(
                ({ original, displayName, effective }) => {
                  const isSelected = selectedExercises.has(original.name);
                  const config = exerciseConfigs.get(original.name);

                  return (
                    <View key={original.name} style={styles.exerciseContainer}>
                      <Pressable
                        style={[
                          styles.exerciseCard,
                          {
                            backgroundColor: isSelected
                              ? colors.primary + "20"
                              : colors.cardBackground,
                            borderColor: isSelected
                              ? colors.primary
                              : colors.borderColor,
                          },
                        ]}
                        onPress={() => toggleExercise(original.name)}
                      >
                        <View style={styles.exerciseHeader}>
                          <View
                            style={[
                              styles.checkbox,
                              {
                                backgroundColor: isSelected
                                  ? colors.primary
                                  : "transparent",
                                borderColor: isSelected
                                  ? colors.primary
                                  : colors.borderColor,
                              },
                            ]}
                          >
                            {isSelected && (
                              <ThemedText style={{ color: "#ffffff" }}>
                                ✓
                              </ThemedText>
                            )}
                          </View>
                          <ThemedText
                            type="defaultSemiBold"
                            style={styles.exerciseName}
                          >
                            {displayName}
                          </ThemedText>
                        </View>
                        <View style={styles.exerciseInfo}>
                          <ThemedText
                            type="small"
                            style={{ color: colors.textSecondary }}
                          >
                            {effective.sets} séries •{" "}
                            {effective.mode === "time"
                              ? `${effective.timePerSet}s`
                              : "Répétitions"}{" "}
                            • Repos: {effective.standardRestSeconds}s
                          </ThemedText>
                        </View>
                      </Pressable>

                      {isSelected && config && (
                        <View
                          style={[
                            styles.configPanel,
                            {
                              backgroundColor: colors.cardBackground,
                              borderColor: colors.borderColor,
                            },
                          ]}
                        >
                          {/* Type selector */}
                          <View style={styles.configRow}>
                            <ThemedText type="small" style={styles.configLabel}>
                              Type d'exécution
                            </ThemedText>
                            <View style={styles.typeButtons}>
                              {SESSION_TYPES.map((type) => (
                                <Pressable
                                  key={type.value}
                                  style={[
                                    styles.miniTypeButton,
                                    {
                                      backgroundColor:
                                        config.type === type.value
                                          ? colors.primary
                                          : colors.cardBackground,
                                      borderColor: colors.borderColor,
                                    },
                                  ]}
                                  onPress={() =>
                                    updateExerciseConfig(original.name, {
                                      type: type.value,
                                    })
                                  }
                                >
                                  <ThemedText
                                    type="small"
                                    style={{
                                      color:
                                        config.type === type.value
                                          ? colors.primaryForeground
                                          : colors.textPrimary,
                                      fontSize: 11,
                                    }}
                                  >
                                    {type.label}
                                  </ThemedText>
                                </Pressable>
                              ))}
                            </View>
                          </View>

                          {/* AMRAP config */}
                          {config.type === "amrap" && (
                            <View style={styles.configRow}>
                              <ThemedText
                                type="small"
                                style={styles.configLabel}
                              >
                                Durée (secondes)
                              </ThemedText>
                              <TextInput
                                style={[
                                  styles.miniInput,
                                  {
                                    backgroundColor: colors.background,
                                    borderColor: colors.borderColor,
                                    color: colors.textPrimary,
                                  },
                                ]}
                                placeholder="600"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="numeric"
                                value={config.amrapTimeLimit?.toString() || ""}
                                onChangeText={(text) =>
                                  updateExerciseConfig(original.name, {
                                    amrapTimeLimit:
                                      Number.parseInt(text) || 600,
                                  })
                                }
                              />
                            </View>
                          )}

                          {/* HIIT config */}
                          {config.type === "hiit" && (
                            <>
                              <View style={styles.configRow}>
                                <ThemedText
                                  type="small"
                                  style={styles.configLabel}
                                >
                                  Travail (s)
                                </ThemedText>
                                <TextInput
                                  style={[
                                    styles.miniInput,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.borderColor,
                                      color: colors.textPrimary,
                                    },
                                  ]}
                                  placeholder="30"
                                  placeholderTextColor={colors.textSecondary}
                                  keyboardType="numeric"
                                  value={
                                    config.hiitWorkSeconds?.toString() || ""
                                  }
                                  onChangeText={(text) =>
                                    updateExerciseConfig(original.name, {
                                      hiitWorkSeconds:
                                        Number.parseInt(text) || 30,
                                    })
                                  }
                                />
                              </View>
                              <View style={styles.configRow}>
                                <ThemedText
                                  type="small"
                                  style={styles.configLabel}
                                >
                                  Repos (s)
                                </ThemedText>
                                <TextInput
                                  style={[
                                    styles.miniInput,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.borderColor,
                                      color: colors.textPrimary,
                                    },
                                  ]}
                                  placeholder="15"
                                  placeholderTextColor={colors.textSecondary}
                                  keyboardType="numeric"
                                  value={
                                    config.hiitRestSeconds?.toString() || ""
                                  }
                                  onChangeText={(text) =>
                                    updateExerciseConfig(original.name, {
                                      hiitRestSeconds:
                                        Number.parseInt(text) || 15,
                                    })
                                  }
                                />
                              </View>
                              <View style={styles.configRow}>
                                <ThemedText
                                  type="small"
                                  style={styles.configLabel}
                                >
                                  Rounds
                                </ThemedText>
                                <TextInput
                                  style={[
                                    styles.miniInput,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.borderColor,
                                      color: colors.textPrimary,
                                    },
                                  ]}
                                  placeholder="8"
                                  placeholderTextColor={colors.textSecondary}
                                  keyboardType="numeric"
                                  value={config.hiitRounds?.toString() || ""}
                                  onChangeText={(text) =>
                                    updateExerciseConfig(original.name, {
                                      hiitRounds: Number.parseInt(text) || 8,
                                    })
                                  }
                                />
                              </View>
                            </>
                          )}

                          {/* EMOM config */}
                          {config.type === "emom" && (
                            <>
                              <View style={styles.configRow}>
                                <ThemedText
                                  type="small"
                                  style={styles.configLabel}
                                >
                                  Intervalle (s)
                                </ThemedText>
                                <TextInput
                                  style={[
                                    styles.miniInput,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.borderColor,
                                      color: colors.textPrimary,
                                    },
                                  ]}
                                  placeholder="60"
                                  placeholderTextColor={colors.textSecondary}
                                  keyboardType="numeric"
                                  value={
                                    config.emomIntervalSeconds?.toString() || ""
                                  }
                                  onChangeText={(text) =>
                                    updateExerciseConfig(original.name, {
                                      emomIntervalSeconds:
                                        Number.parseInt(text) || 60,
                                    })
                                  }
                                />
                              </View>
                              <View style={styles.configRow}>
                                <ThemedText
                                  type="small"
                                  style={styles.configLabel}
                                >
                                  Rounds
                                </ThemedText>
                                <TextInput
                                  style={[
                                    styles.miniInput,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.borderColor,
                                      color: colors.textPrimary,
                                    },
                                  ]}
                                  placeholder="10"
                                  placeholderTextColor={colors.textSecondary}
                                  keyboardType="numeric"
                                  value={config.emomRounds?.toString() || ""}
                                  onChangeText={(text) =>
                                    updateExerciseConfig(original.name, {
                                      emomRounds: Number.parseInt(text) || 10,
                                    })
                                  }
                                />
                              </View>
                            </>
                          )}
                        </View>
                      )}
                    </View>
                  );
                },
              )}
            </View>
          )}

          {errors.selectedExercises && (
            <ThemedText style={[styles.error, { color: colors.destructive }]}>
              {errors.selectedExercises.message}
            </ThemedText>
          )}
        </View>

        {/* Planification Section */}
        <View style={styles.section}>
          <ThemedText type="title" style={styles.sectionTitle}>
            Planification
          </ThemedText>

          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Date de la séance
            </ThemedText>
            <Controller
              control={control}
              name="scheduledDate"
              render={({ field: { onChange, value } }) => (
                <>
                  <Pressable
                    style={[
                      styles.pickerButton,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.borderColor,
                      },
                    ]}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <ThemedText
                      style={{
                        color: value
                          ? colors.textPrimary
                          : colors.textSecondary,
                      }}
                    >
                      {value || "Sélectionner une date"}
                    </ThemedText>
                  </Pressable>
                  {showDatePicker && (
                    <DateTimePicker
                      value={selectedDate}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={(event, date) => {
                        setShowDatePicker(Platform.OS === "ios");
                        if (date) {
                          setSelectedDate(date);
                          const dateString = date.toISOString().split("T")[0];
                          onChange(dateString);
                        }
                      }}
                    />
                  )}
                </>
              )}
            />
          </View>

          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Heure de la séance
            </ThemedText>
            <Controller
              control={control}
              name="scheduledTime"
              render={({ field: { onChange, value } }) => (
                <>
                  <Pressable
                    style={[
                      styles.pickerButton,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.borderColor,
                      },
                    ]}
                    onPress={() => setShowTimePicker(true)}
                  >
                    <ThemedText
                      style={{
                        color: value
                          ? colors.textPrimary
                          : colors.textSecondary,
                      }}
                    >
                      {value || "Sélectionner une heure"}
                    </ThemedText>
                  </Pressable>
                  {showTimePicker && (
                    <DateTimePicker
                      value={selectedTime}
                      mode="time"
                      is24Hour={true}
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={(event, time) => {
                        setShowTimePicker(Platform.OS === "ios");
                        if (time) {
                          setSelectedTime(time);
                          const hours = time
                            .getHours()
                            .toString()
                            .padStart(2, "0");
                          const minutes = time
                            .getMinutes()
                            .toString()
                            .padStart(2, "0");
                          onChange(`${hours}:${minutes}`);
                        }
                      }}
                    />
                  )}
                </>
              )}
            />
          </View>

          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Répétition
            </ThemedText>
            <Controller
              control={control}
              name="recurrence"
              render={({ field: { onChange, value } }) => (
                <View style={styles.recurrenceOptions}>
                  {[
                    { value: "none", label: "Aucune" },
                    { value: "daily", label: "Tous les jours" },
                    { value: "monday", label: "Tous les lundis" },
                    { value: "tuesday", label: "Tous les mardis" },
                    { value: "wednesday", label: "Tous les mercredis" },
                    { value: "thursday", label: "Tous les jeudis" },
                    { value: "friday", label: "Tous les vendredis" },
                    { value: "saturday", label: "Tous les samedis" },
                    { value: "sunday", label: "Tous les dimanches" },
                  ].map((option) => (
                    <Pressable
                      key={option.value}
                      style={[
                        styles.recurrenceOption,
                        {
                          backgroundColor:
                            value === option.value
                              ? colors.primary + "20"
                              : colors.cardBackground,
                          borderColor:
                            value === option.value
                              ? colors.primary
                              : colors.borderColor,
                        },
                      ]}
                      onPress={() => onChange(option.value)}
                    >
                      <View
                        style={[
                          styles.radio,
                          {
                            backgroundColor:
                              value === option.value
                                ? colors.primary
                                : "transparent",
                            borderColor:
                              value === option.value
                                ? colors.primary
                                : colors.borderColor,
                          },
                        ]}
                      >
                        {value === option.value && (
                          <View
                            style={[
                              styles.radioInner,
                              { backgroundColor: "#ffffff" },
                            ]}
                          />
                        )}
                      </View>
                      <ThemedText style={styles.recurrenceLabel}>
                        {option.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              )}
            />

            {/* Avertissement si le jour sélectionné est un jour de repos */}
            {watch("recurrence") &&
              watch("recurrence") !== "none" &&
              watch("recurrence") !== "daily" &&
              restDaySettings.settings.isEnabled &&
              getDayOfWeekFromRecurrence(watch("recurrence") || "") ===
                restDaySettings.settings.restDay && (
                <View
                  style={[
                    styles.warningBox,
                    {
                      borderColor: colors.destructive,
                      backgroundColor: colors.destructive + "10",
                    },
                  ]}
                >
                  <ThemedText
                    style={[styles.warningText, { color: colors.destructive }]}
                  >
                    ⚠️ Attention : Ce jour est configuré comme jour de repos
                  </ThemedText>
                </View>
              )}
          </View>
        </View>

        <Pressable
          style={[
            styles.submitButton,
            {
              backgroundColor: colors.primary,
              opacity: isSubmitting ? 0.6 : 1,
            },
          ]}
          onPress={handleSubmit(onSubmit)}
          disabled={isSubmitting}
        >
          <ThemedText
            style={[styles.submitText, { color: colors.primaryForeground }]}
          >
            {isSubmitting ? "Création..." : "Créer la séance"}
          </ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 16,
    paddingTop: 60,
    gap: 12,
  },
  backButton: {
    alignSelf: "flex-start",
  },
  form: {
    flex: 1,
  },
  formContent: {
    padding: 16,
    paddingBottom: 120,
  },
  field: {
    marginBottom: 24,
  },
  label: {
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  pickerButton: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    fontSize: 16,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  error: {
    marginTop: 4,
    fontSize: 12,
  },
  hint: {
    marginBottom: 12,
    fontSize: 12,
  },
  exerciseList: {
    gap: 12,
    marginTop: 8,
  },
  exerciseContainer: {
    gap: 8,
  },
  exerciseCard: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 2,
    gap: 8,
  },
  exerciseHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseName: {
    flex: 1,
  },
  exerciseInfo: {
    paddingLeft: 36,
  },
  configPanel: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  configRow: {
    gap: 6,
  },
  configLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  typeButtons: {
    flexDirection: "row",
    gap: 6,
  },
  miniTypeButton: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: "center",
  },
  miniInput: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
  },
  section: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#333",
  },
  sectionTitle: {
    fontSize: 20,
    marginBottom: 16,
  },
  recurrenceOptions: {
    gap: 10,
  },
  recurrenceOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 10,
    borderWidth: 2,
    gap: 12,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  recurrenceLabel: {
    flex: 1,
    fontSize: 15,
  },
  warningBox: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  warningText: {
    fontSize: 14,
    fontWeight: "500",
  },
  submitButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  submitText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
