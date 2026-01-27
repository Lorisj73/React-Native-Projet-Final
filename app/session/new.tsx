import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
    addExerciseToSession,
    createSession,
    getAllExercises,
    type Exercise,
} from "@/services/database";
import { zodResolver } from "@hookform/resolvers/zod";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { z } from "zod";

const sessionSchema = z.object({
  name: z.string().min(3, "Le nom doit contenir au moins 3 caractères"),
  scheduled_date: z.string().optional(),
  scheduled_time: z.string().optional(),
  recurrence: z.string().optional(),
});

type SessionFormData = z.infer<typeof sessionSchema>;

const SESSION_TYPES = [
  { value: "standard", label: "Standard", description: "Sets classiques" },
  { value: "amrap", label: "AMRAP", description: "Max de rounds" },
  { value: "hiit", label: "HIIT", description: "Intervalles" },
  { value: "emom", label: "EMOM", description: "Chaque minute" },
] as const;

type ExerciseConfig = {
  exerciseId: number;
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

export default function NewSessionScreen() {
  const { programId } = useLocalSearchParams<{ programId?: string }>();
  const colors = useSemanticColors();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<Set<number>>(
    new Set(),
  );
  const [exerciseConfigs, setExerciseConfigs] = useState<
    Map<number, ExerciseConfig>
  >(new Map());

  useEffect(() => {
    (async () => {
      const data = await getAllExercises();
      setExercises(data);
    })();
  }, []);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SessionFormData>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      name: "",
      scheduled_date: "",
      scheduled_time: "",
      recurrence: "",
    },
  });

  const toggleExercise = useCallback((exerciseId: number) => {
    setSelectedExercises((prev) => {
      const next = new Set(prev);
      if (next.has(exerciseId)) {
        next.delete(exerciseId);
        setExerciseConfigs((configs) => {
          const newConfigs = new Map(configs);
          newConfigs.delete(exerciseId);
          return newConfigs;
        });
      } else {
        next.add(exerciseId);
        setExerciseConfigs((configs) => {
          const newConfigs = new Map(configs);
          newConfigs.set(exerciseId, {
            exerciseId,
            type: "standard",
          });
          return newConfigs;
        });
      }
      return next;
    });
  }, []);

  const updateExerciseConfig = useCallback(
    (exerciseId: number, updates: Partial<ExerciseConfig>) => {
      setExerciseConfigs((configs) => {
        const newConfigs = new Map(configs);
        const current = newConfigs.get(exerciseId) || {
          exerciseId,
          type: "standard",
        };
        newConfigs.set(exerciseId, { ...current, ...updates });
        return newConfigs;
      });
    },
    [],
  );

  const onSubmit = useCallback(
    async (data: SessionFormData) => {
      try {
        // Determine session type based on exercises (if all same type, use that, otherwise "standard")
        const exerciseTypes = Array.from(selectedExercises).map(
          (id) => exerciseConfigs.get(id)?.type || "standard",
        );
        const allSameType = exerciseTypes.every((t) => t === exerciseTypes[0]);
        const sessionType = allSameType ? exerciseTypes[0] : "standard";

        const sessionId = await createSession({
          program_id: programId ? Number.parseInt(programId) : undefined,
          name: data.name,
          type: sessionType,
          scheduled_date: data.scheduled_date || undefined,
          scheduled_time: data.scheduled_time || undefined,
          recurrence: data.recurrence || undefined,
        });

        // Add selected exercises to session with their configs
        let orderIndex = 0;
        for (const exerciseId of selectedExercises) {
          const exercise = exercises.find((e) => e.id === exerciseId);
          const config = exerciseConfigs.get(exerciseId);
          if (exercise && config) {
            await addExerciseToSession({
              session_id: sessionId,
              exercise_id: exerciseId,
              order_index: orderIndex++,
              sets: exercise.default_sets,
              time_per_set: exercise.default_time_per_set ?? undefined,
              rest_seconds: exercise.default_rest_seconds,
              long_rest_seconds: exercise.default_long_rest_seconds,
              // Store exercise-specific config as JSON in a custom field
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
    [programId, selectedExercises, exercises, exerciseConfigs],
  );

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ThemedText>← Retour</ThemedText>
        </Pressable>
        <ThemedText type="title">Nouvelle Séance</ThemedText>
      </View>

      <ScrollView style={styles.form} keyboardShouldPersistTaps="handled">
        {/* Name */}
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
                placeholder="Ex: Full Body A"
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

        {/* Date */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Date planifiée
          </ThemedText>
          <Controller
            control={control}
            name="scheduled_date"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.borderColor,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSecondary}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />
        </View>

        {/* Time */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Heure planifiée
          </ThemedText>
          <Controller
            control={control}
            name="scheduled_time"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.borderColor,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="HH:MM"
                placeholderTextColor={colors.textSecondary}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />
        </View>

        {/* Recurrence */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Répétition
          </ThemedText>
          <Controller
            control={control}
            name="recurrence"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.borderColor,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Ex: Tous les lundis et jeudis"
                placeholderTextColor={colors.textSecondary}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
              />
            )}
          />
        </View>

        {/* Exercises */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Exercices
          </ThemedText>
          <View style={styles.exerciseList}>
            {exercises.map((exercise) => {
              const isSelected = selectedExercises.has(exercise.id);
              const config = exerciseConfigs.get(exercise.id);

              return (
                <View key={exercise.id} style={styles.exerciseContainer}>
                  <Pressable
                    style={[
                      styles.exerciseCard,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.borderColor,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                    onPress={() => toggleExercise(exercise.id)}
                  >
                    <View style={styles.exerciseInfo}>
                      <ThemedText type="defaultSemiBold">
                        {exercise.name}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        {exercise.mode === "time" ? "Temps" : "Répétitions"} •{" "}
                        {exercise.default_sets} sets
                      </ThemedText>
                    </View>
                    {isSelected && (
                      <ThemedText style={{ color: colors.primary }}>
                        ✓
                      </ThemedText>
                    )}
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
                                updateExerciseConfig(exercise.id, {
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
                          <ThemedText type="small" style={styles.configLabel}>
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
                              updateExerciseConfig(exercise.id, {
                                amrapTimeLimit: Number.parseInt(text) || 600,
                              })
                            }
                          />
                        </View>
                      )}

                      {/* HIIT config */}
                      {config.type === "hiit" && (
                        <>
                          <View style={styles.configRow}>
                            <ThemedText type="small" style={styles.configLabel}>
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
                              value={config.hiitWorkSeconds?.toString() || ""}
                              onChangeText={(text) =>
                                updateExerciseConfig(exercise.id, {
                                  hiitWorkSeconds: Number.parseInt(text) || 30,
                                })
                              }
                            />
                          </View>
                          <View style={styles.configRow}>
                            <ThemedText type="small" style={styles.configLabel}>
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
                              value={config.hiitRestSeconds?.toString() || ""}
                              onChangeText={(text) =>
                                updateExerciseConfig(exercise.id, {
                                  hiitRestSeconds: Number.parseInt(text) || 15,
                                })
                              }
                            />
                          </View>
                          <View style={styles.configRow}>
                            <ThemedText type="small" style={styles.configLabel}>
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
                                updateExerciseConfig(exercise.id, {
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
                            <ThemedText type="small" style={styles.configLabel}>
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
                                updateExerciseConfig(exercise.id, {
                                  emomIntervalSeconds:
                                    Number.parseInt(text) || 60,
                                })
                              }
                            />
                          </View>
                          <View style={styles.configRow}>
                            <ThemedText type="small" style={styles.configLabel}>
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
                                updateExerciseConfig(exercise.id, {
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
            })}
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
    padding: 16,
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
  error: {
    marginTop: 4,
    fontSize: 12,
  },
  typeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  typeCard: {
    flex: 1,
    minWidth: "45%",
    padding: 16,
    borderRadius: 12,
  },
  typeDescription: {
    marginTop: 4,
    opacity: 0.7,
  },
  exerciseList: {
    gap: 8,
  },
  exerciseContainer: {
    marginBottom: 8,
  },
  exerciseCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 12,
  },
  exerciseInfo: {
    flex: 1,
  },
  configPanel: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 12,
  },
  configRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  configLabel: {
    flex: 1,
    opacity: 0.8,
  },
  typeButtons: {
    flexDirection: "row",
    gap: 6,
    flex: 2,
    flexWrap: "wrap",
  },
  miniTypeButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
  },
  miniInput: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
    minWidth: 80,
    textAlign: "center",
  },
  submitButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 32,
  },
  submitText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
