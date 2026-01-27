import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useExerciseCustomization } from "@/hooks/use-exercise-customization";
import { useRestDaySettings } from "@/hooks/use-rest-day-settings";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
    addExerciseToSession,
    deleteSessionExercises,
    getAllExercises,
    getSessionById,
    getSessionExercises,
    updateSession,
    type Session,
} from "@/services/database";
import { zodResolver } from "@hookform/resolvers/zod";
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { z } from "zod";

const programSchema = z.object({
  name: z.string().min(3, "Le nom doit contenir au moins 3 caractères").max(50, "Le nom est trop long"),
  description: z.string().max(200, "La description est trop longue").optional(),
  selectedExercises: z.array(z.string()).min(1, "Sélectionnez au moins un exercice"),
  scheduledDate: z.string().optional(),
  scheduledTime: z.string().optional(),
  recurrence: z.string().optional(),
});

type ProgramFormData = z.infer<typeof programSchema>;

export default function EditSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useSemanticColors();
  const { getExercisesWithCustomizations, isLoaded } = useExerciseCustomization();
  const restDaySettings = useRestDaySettings();
  const [selectedExercises, setSelectedExercises] = useState<Set<string>>(new Set());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setValue,
    watch,
    reset,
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

  // Load session data
  useEffect(() => {
    const loadSession = async () => {
      if (!id) return;

      try {
        const sessionId = Number.parseInt(id);
        const [sessionData, sessionExercises, allExercises] = await Promise.all([
          getSessionById(sessionId),
          getSessionExercises(sessionId),
          getAllExercises(),
        ]);

        if (!sessionData) {
          router.back();
          return;
        }

        setSession(sessionData);

        // Get exercise names from session exercises
        const exerciseMap = new Map(allExercises.map(ex => [ex.id, ex.name]));
        const exerciseNames = sessionExercises
          .map(se => exerciseMap.get(se.exercise_id))
          .filter((name): name is string => name !== undefined);

        setSelectedExercises(new Set(exerciseNames));

        // Parse date and time
        if (sessionData.scheduled_date) {
          setSelectedDate(new Date(sessionData.scheduled_date + 'T00:00:00'));
        }
        if (sessionData.scheduled_time) {
          const [hours, minutes] = sessionData.scheduled_time.split(':');
          const time = new Date();
          time.setHours(parseInt(hours), parseInt(minutes));
          setSelectedTime(time);
        }

        // Reset form with loaded data
        reset({
          name: sessionData.name,
          description: "",
          selectedExercises: exerciseNames,
          scheduledDate: sessionData.scheduled_date || "",
          scheduledTime: sessionData.scheduled_time || "",
          recurrence: sessionData.recurrence || "none",
        });
      } catch (error) {
        console.error('Failed to load session:', error);
      } finally {
        setLoading(false);
      }
    };

    loadSession();
  }, [id, reset]);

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

  const toggleExercise = useCallback((exerciseName: string) => {
    setSelectedExercises(prev => {
      const newSet = new Set(prev);
      if (newSet.has(exerciseName)) {
        newSet.delete(exerciseName);
      } else {
        newSet.add(exerciseName);
      }
      setValue("selectedExercises", Array.from(newSet));
      return newSet;
    });
  }, [setValue]);

  const onSubmit = useCallback(async (data: ProgramFormData) => {
    if (!session) return;

    try {
      // Update session
      await updateSession(session.id, {
        name: data.name,
        type: session.type,
        scheduled_date: data.scheduledDate || undefined,
        scheduled_time: data.scheduledTime || undefined,
        recurrence: data.recurrence || undefined,
      });

      // Delete existing exercises
      await deleteSessionExercises(session.id);

      // Add new exercises
      const allExercises = await getAllExercises();
      const exerciseMap = new Map(allExercises.map(ex => [ex.name, ex]));

      const selectedExercisesData = getExercisesWithCustomizations()
        .filter(({ original }) => data.selectedExercises.includes(original.name))
        .map(({ effective }) => effective);

      for (let i = 0; i < selectedExercisesData.length; i++) {
        const exercise = selectedExercisesData[i];
        const dbExercise = exerciseMap.get(exercise.name);

        if (dbExercise) {
          await addExerciseToSession({
            session_id: session.id,
            exercise_id: dbExercise.id,
            order_index: i,
            sets: exercise.sets,
            time_per_set: exercise.mode === 'time' ? exercise.timePerSet : undefined,
            rest_seconds: exercise.standardRestSeconds,
            long_rest_seconds: exercise.longRestSeconds,
          });
        }
      }

      router.back();
    } catch (error) {
      console.error('Failed to update session:', error);
      alert('Erreur lors de la mise à jour de la séance');
    }
  }, [session, getExercisesWithCustomizations]);

  const handleDateChange = useCallback((event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }

    if (date) {
      setSelectedDate(date);
      const dateString = date.toISOString().split('T')[0];
      setValue('scheduledDate', dateString);
    }
  }, [setValue]);

  const handleTimeChange = useCallback((event: any, time?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
    }

    if (time) {
      setSelectedTime(time);
      const timeString = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
      setValue('scheduledTime', timeString);
    }
  }, [setValue]);

  if (loading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </ThemedView>
    );
  }

  if (!session || !isLoaded) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Séance introuvable</ThemedText>
      </ThemedView>
    );
  }

  const recurrenceOptions = [
    { value: 'none', label: 'Aucune' },
    { value: 'daily', label: 'Tous les jours' },
    { value: 'monday', label: 'Tous les lundis' },
    { value: 'tuesday', label: 'Tous les mardis' },
    { value: 'wednesday', label: 'Tous les mercredis' },
    { value: 'thursday', label: 'Tous les jeudis' },
    { value: 'friday', label: 'Tous les vendredis' },
    { value: 'saturday', label: 'Tous les samedis' },
    { value: 'sunday', label: 'Tous les dimanches' },
  ];

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ThemedText style={{ color: colors.primary }}>← Annuler</ThemedText>
        </Pressable>
        <ThemedText type="title">Modifier la séance</ThemedText>
      </View>

      <ScrollView style={styles.form} contentContainerStyle={styles.formContent}>
        {/* Name Field */}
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
                onBlur={onBlur}
                onChangeText={onChange}
                value={value}
                placeholder="Ex: Séance du matin"
                placeholderTextColor={colors.textSecondary}
              />
            )}
          />
          {errors.name && (
            <ThemedText style={[styles.error, { color: colors.destructive }]}>
              {errors.name.message}
            </ThemedText>
          )}
        </View>

        {/* Exercise Selection */}
        <View style={styles.field}>
          <ThemedText type="defaultSemiBold" style={styles.label}>
            Exercices *
          </ThemedText>
          <ThemedText type="small" style={[styles.hint, { color: colors.textSecondary }]}>
            Sélectionnez les exercices à inclure dans cette séance
          </ThemedText>
          <View style={styles.exerciseList}>
            {getExercisesWithCustomizations().map(({ original, displayName, effective }) => (
              <Pressable
                key={original.name}
                style={[
                  styles.exerciseCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: selectedExercises.has(original.name)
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
                        backgroundColor: selectedExercises.has(original.name)
                          ? colors.primary
                          : 'transparent',
                        borderColor: selectedExercises.has(original.name)
                          ? colors.primary
                          : colors.borderColor,
                      },
                    ]}
                  >
                    {selectedExercises.has(original.name) && (
                      <ThemedText style={{ color: colors.primaryForeground }}>✓</ThemedText>
                    )}
                  </View>
                  <ThemedText type="defaultSemiBold" style={styles.exerciseName}>
                    {displayName}
                  </ThemedText>
                </View>
                <View style={styles.exerciseInfo}>
                  <ThemedText type="small" style={{ color: colors.textSecondary }}>
                    {effective.sets} séries • {effective.mode === 'time' ? `${effective.timePerSet}s` : 'répétitions'}
                  </ThemedText>
                </View>
              </Pressable>
            ))}
          </View>
          {errors.selectedExercises && (
            <ThemedText style={[styles.error, { color: colors.destructive }]}>
              {errors.selectedExercises.message}
            </ThemedText>
          )}
        </View>

        {/* Schedule Section */}
        <View style={[styles.section, { borderTopColor: colors.borderColor }]}>
          <ThemedText type="subtitle" style={styles.sectionTitle}>
            Planification (optionnel)
          </ThemedText>

          {/* Date Picker */}
          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Date
            </ThemedText>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={[
                styles.pickerButton,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.borderColor,
                },
              ]}
            >
              <ThemedText>
                {watch('scheduledDate') || 'Sélectionner une date'}
              </ThemedText>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
                minimumDate={new Date()}
              />
            )}
          </View>

          {/* Time Picker */}
          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Heure
            </ThemedText>
            <Pressable
              onPress={() => setShowTimePicker(true)}
              style={[
                styles.pickerButton,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.borderColor,
                },
              ]}
            >
              <ThemedText>
                {watch('scheduledTime') || 'Sélectionner une heure'}
              </ThemedText>
            </Pressable>
            {showTimePicker && (
              <DateTimePicker
                value={selectedTime}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleTimeChange}
                is24Hour={true}
              />
            )}
          </View>

          {/* Recurrence */}
          <View style={styles.field}>
            <ThemedText type="defaultSemiBold" style={styles.label}>
              Récurrence
            </ThemedText>
            <Controller
              control={control}
              name="recurrence"
              render={({ field: { onChange, value } }) => (
                <View style={styles.recurrenceOptions}>
                  {recurrenceOptions.map((option) => (
                    <Pressable
                      key={option.value}
                      style={[
                        styles.recurrenceOption,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: value === option.value ? colors.primary : colors.borderColor,
                        },
                      ]}
                      onPress={() => onChange(option.value)}
                    >
                      <View style={[
                        styles.radio,
                        {
                          backgroundColor: value === option.value ? colors.primary : "transparent",
                          borderColor: value === option.value ? colors.primary : colors.borderColor,
                        },
                      ]}>
                        {value === option.value && (
                          <View style={[styles.radioInner, { backgroundColor: "#ffffff" }]} />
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

            {/* Rest day warning */}
            {watch('recurrence') && 
             watch('recurrence') !== 'none' && 
             watch('recurrence') !== 'daily' &&
             restDaySettings.settings.isEnabled &&
             getDayOfWeekFromRecurrence(watch('recurrence') || '') === restDaySettings.settings.restDay && (
              <View style={[
                styles.warningBox,
                { 
                  borderColor: colors.destructive,
                  backgroundColor: colors.destructive + '10',
                }
              ]}>
                <ThemedText style={[styles.warningText, { color: colors.destructive }]}>
                  ⚠️ Attention : Ce jour est configuré comme jour de repos
                </ThemedText>
              </View>
            )}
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
            {isSubmitting ? "Mise à jour..." : "Enregistrer les modifications"}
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 16,
    paddingTop: 60,
    gap: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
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
  exerciseCard: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 2,
    gap: 8,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseName: {
    flex: 1,
  },
  exerciseInfo: {
    paddingLeft: 36,
  },
  section: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
  },
  sectionTitle: {
    fontSize: 20,
    marginBottom: 16,
  },
  recurrenceOptions: {
    gap: 10,
  },
  recurrenceOption: {
    flexDirection: 'row',
    alignItems: 'center',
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
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '500',
  },
  submitButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
