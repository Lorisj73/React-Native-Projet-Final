import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import { createSession, getAllExercises, addExerciseToSession, type Exercise } from "@/services/database";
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
  Switch,
  Platform,
} from "react-native";
import { z } from "zod";

const sessionSchema = z.object({
  name: z.string().min(3, "Le nom doit contenir au moins 3 caractères"),
  type: z.enum(["standard", "amrap", "hiit", "emom"]),
  scheduled_date: z.string().optional(),
  scheduled_time: z.string().optional(),
  recurrence: z.string().optional(),
});

type SessionFormData = z.infer<typeof sessionSchema>;

const SESSION_TYPES = [
  { value: "standard", label: "Standard", description: "Séance classique avec sets et reps" },
  { value: "amrap", label: "AMRAP", description: "Autant de tours que possible" },
  { value: "hiit", label: "HIIT", description: "Alternance effort/repos" },
  { value: "emom", label: "EMOM", description: "Répétitions au début de chaque minute" },
] as const;

export default function NewSessionScreen() {
  const { programId } = useLocalSearchParams<{ programId?: string }>();
  const colors = useSemanticColors();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExercises, setSelectedExercises] = useState<Set<number>>(new Set());

  useEffect(() => {
    (async () => {
      const data = await getAllExercises();
      setExercises(data);
    })();
  }, []);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SessionFormData>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      name: "",
      type: "standard",
      scheduled_date: "",
      scheduled_time: "",
      recurrence: "",
    },
  });

  const selectedType = watch("type");

  const toggleExercise = useCallback((exerciseId: number) => {
    setSelectedExercises(prev => {
      const next = new Set(prev);
      if (next.has(exerciseId)) {
        next.delete(exerciseId);
      } else {
        next.add(exerciseId);
      }
      return next;
    });
  }, []);

  const onSubmit = useCallback(
    async (data: SessionFormData) => {
      try {
        const sessionId = await createSession({
          program_id: programId ? Number.parseInt(programId) : undefined,
          name: data.name,
          type: data.type,
          scheduled_date: data.scheduled_date || undefined,
          scheduled_time: data.scheduled_time || undefined,
          recurrence: data.recurrence || undefined,
        });

        // Add selected exercises to session
        let orderIndex = 0;
        for (const exerciseId of selectedExercises) {
          const exercise = exercises.find(e => e.id === exerciseId);
          if (exercise) {
            await addExerciseToSession({
              session_id: sessionId,
              exercise_id: exerciseId,
              order_index: orderIndex++,
              sets: exercise.default_sets,
              time_per_set: exercise.default_time_per_set ?? undefined,
              rest_seconds: exercise.default_rest_seconds,
              long_rest_seconds: exercise.default_long_rest_seconds,
            });
          }
        }

        router.back();
      } catch (error) {
        console.error("Failed to create session:", error);
      }
    },
    [programId, selectedExercises, exercises]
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
                    borderColor: errors.name ? colors.destructive : colors.borderColor,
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

        {/* Type */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Type de séance *
          </ThemedText>
          <Controller
            control={control}
            name="type"
            render={({ field: { onChange, value } }) => (
              <View style={styles.typeGrid}>
                {SESSION_TYPES.map((type) => (
                  <Pressable
                    key={type.value}
                    style={[
                      styles.typeCard,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: value === type.value ? colors.primary : colors.borderColor,
                        borderWidth: value === type.value ? 2 : 1,
                      },
                    ]}
                    onPress={() => onChange(type.value)}
                  >
                    <ThemedText type="defaultSemiBold">{type.label}</ThemedText>
                    <ThemedText type="small" style={styles.typeDescription}>
                      {type.description}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            )}
          />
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
            {exercises.map((exercise) => (
              <Pressable
                key={exercise.id}
                style={[
                  styles.exerciseCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: selectedExercises.has(exercise.id)
                      ? colors.primary
                      : colors.borderColor,
                    borderWidth: selectedExercises.has(exercise.id) ? 2 : 1,
                  },
                ]}
                onPress={() => toggleExercise(exercise.id)}
              >
                <View style={styles.exerciseInfo}>
                  <ThemedText type="defaultSemiBold">{exercise.name}</ThemedText>
                  <ThemedText type="small" style={{ color: colors.textSecondary }}>
                    {exercise.mode === "time" ? "Temps" : "Répétitions"} • {exercise.default_sets} sets
                  </ThemedText>
                </View>
                {selectedExercises.has(exercise.id) && (
                  <ThemedText style={{ color: colors.primary }}>✓</ThemedText>
                )}
              </Pressable>
            ))}
          </View>
        </View>

        <Pressable
          style={[
            styles.submitButton,
            { backgroundColor: colors.primary, opacity: isSubmitting ? 0.6 : 1 },
          ]}
          onPress={handleSubmit(onSubmit)}
          disabled={isSubmitting}
        >
          <ThemedText style={[styles.submitText, { color: colors.primaryForeground }]}>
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
