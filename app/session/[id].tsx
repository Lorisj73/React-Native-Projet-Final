import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
    deleteSession,
    getExerciseById,
    getSessionById,
    getSessionExercises,
    type Exercise,
    type Session,
    type SessionExercise,
} from "@/services/database";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

interface ExerciseWithDetails extends SessionExercise {
  exercise: Exercise;
}

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [session, setSession] = useState<Session | null>(null);
  const [exercises, setExercises] = useState<ExerciseWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const colors = useSemanticColors();

  const loadData = useCallback(async () => {
    if (!id) return;

    try {
      const sessionId = Number.parseInt(id);
      const [sessionData, sessionExercises] = await Promise.all([
        getSessionById(sessionId),
        getSessionExercises(sessionId),
      ]);

      setSession(sessionData);

      // Load exercise details for each session exercise
      const exercisesWithDetails = await Promise.all(
        sessionExercises.map(async (se) => {
          const exercise = await getExerciseById(se.exercise_id);
          return {
            ...se,
            exercise: exercise!,
          };
        })
      );

      setExercises(exercisesWithDetails.filter((e) => e.exercise));
    } catch (error) {
      console.error('Failed to load session:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDelete = useCallback(async () => {
    if (!session) return;

    Alert.alert(
      "Supprimer la séance",
      "Êtes-vous sûr de vouloir supprimer cette séance ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteSession(session.id);
              router.back();
            } catch (error) {
              console.error('Failed to delete session:', error);
              Alert.alert("Erreur", "Impossible de supprimer la séance");
            }
          },
        },
      ]
    );
  }, [session]);

  if (loading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </ThemedView>
    );
  }

  if (!session) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Séance introuvable</ThemedText>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <ThemedText style={{ color: colors.primary }}>← Retour</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  const formatRecurrence = (recurrence: string | null) => {
    if (!recurrence || recurrence === 'none') return null;
    
    const recurrenceMap: Record<string, string> = {
      daily: 'Tous les jours',
      monday: 'Tous les lundis',
      tuesday: 'Tous les mardis',
      wednesday: 'Tous les mercredis',
      thursday: 'Tous les jeudis',
      friday: 'Tous les vendredis',
      saturday: 'Tous les samedis',
      sunday: 'Tous les dimanches',
    };
    
    return recurrenceMap[recurrence] || recurrence;
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <ThemedText style={{ color: colors.primary }}>← Retour</ThemedText>
            </Pressable>
            
            <Pressable 
              onPress={() => router.push(`/session/edit/${id}`)}
              style={[styles.editButton, { backgroundColor: colors.primary }]}
            >
              <ThemedText style={[styles.editButtonText, { color: colors.primaryForeground }]}>
                ✏️ Modifier
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.titleRow}>
            <ThemedText type="title" style={styles.title}>
              {session.name}
            </ThemedText>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: colors.primary + '20' },
              ]}
            >
              <ThemedText style={[styles.typeText, { color: colors.primary }]}>
                {session.type.toUpperCase()}
              </ThemedText>
            </View>
          </View>

          {/* Schedule Information */}
          <View style={styles.scheduleSection}>
            {session.scheduled_date && (
              <View style={styles.infoRow}>
                <ThemedText type="defaultSemiBold">📅 Date:</ThemedText>
                <ThemedText>
                  {new Date(session.scheduled_date).toLocaleDateString('fr-FR', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </ThemedText>
              </View>
            )}

            {session.scheduled_time && (
              <View style={styles.infoRow}>
                <ThemedText type="defaultSemiBold">🕐 Heure:</ThemedText>
                <ThemedText>{session.scheduled_time}</ThemedText>
              </View>
            )}

            {formatRecurrence(session.recurrence) && (
              <View style={styles.infoRow}>
                <ThemedText type="defaultSemiBold">🔄 Récurrence:</ThemedText>
                <ThemedText>{formatRecurrence(session.recurrence)}</ThemedText>
              </View>
            )}

            {!session.scheduled_date && !session.scheduled_time && !formatRecurrence(session.recurrence) && (
              <View style={styles.infoRow}>
                <ThemedText type="muted">Séance non planifiée</ThemedText>
              </View>
            )}
          </View>
        </View>

        {/* Exercises List */}
        <View style={styles.exercisesSection}>
          <ThemedText type="subtitle" style={styles.sectionTitle}>
            Exercices ({exercises.length})
          </ThemedText>

          {exercises.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
              <ThemedText type="muted">Aucun exercice dans cette séance</ThemedText>
            </View>
          ) : (
            exercises.map((exerciseData, index) => (
              <View
                key={exerciseData.id}
                style={[
                  styles.exerciseCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.borderColor,
                  },
                ]}
              >
                <View style={styles.exerciseHeader}>
                  <View style={[styles.exerciseNumber, { backgroundColor: colors.primary }]}>
                    <ThemedText style={[styles.exerciseNumberText, { color: colors.primaryForeground }]}>
                      {index + 1}
                    </ThemedText>
                  </View>
                  <ThemedText type="defaultSemiBold" style={styles.exerciseName}>
                    {exerciseData.exercise.name}
                  </ThemedText>
                </View>

                {exerciseData.exercise.description && (
                  <ThemedText type="small" style={styles.exerciseDescription}>
                    {exerciseData.exercise.description}
                  </ThemedText>
                )}

                <View style={styles.exerciseDetails}>
                  <View style={styles.detailRow}>
                    <ThemedText type="small" style={{ color: colors.textSecondary }}>
                      📊 Séries:
                    </ThemedText>
                    <ThemedText type="small">{exerciseData.sets}</ThemedText>
                  </View>

                  {exerciseData.exercise.mode === 'time' && exerciseData.time_per_set && (
                    <View style={styles.detailRow}>
                      <ThemedText type="small" style={{ color: colors.textSecondary }}>
                        ⏱️ Durée:
                      </ThemedText>
                      <ThemedText type="small">{exerciseData.time_per_set}s par série</ThemedText>
                    </View>
                  )}

                  <View style={styles.detailRow}>
                    <ThemedText type="small" style={{ color: colors.textSecondary }}>
                      😮‍💨 Repos:
                    </ThemedText>
                    <ThemedText type="small">{exerciseData.rest_seconds}s</ThemedText>
                  </View>

                  <View style={styles.detailRow}>
                    <ThemedText type="small" style={{ color: colors.textSecondary }}>
                      💪 Repos long:
                    </ThemedText>
                    <ThemedText type="small">{exerciseData.long_rest_seconds}s</ThemedText>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Actions */}
        <View style={styles.actionsSection}>
          <Pressable
            onPress={handleDelete}
            style={[styles.deleteButton, { backgroundColor: colors.destructive }]}
          >
            <ThemedText style={[styles.deleteButtonText, { color: colors.destructiveForeground }]}>
              🗑️ Supprimer la séance
            </ThemedText>
          </Pressable>
        </View>

        <View style={styles.bottomPadding} />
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
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  content: {
    padding: 16,
    paddingTop: 60,
  },
  header: {
    marginBottom: 24,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  editButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  backLink: {
    marginTop: 16,
    padding: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    gap: 12,
  },
  title: {
    flex: 1,
  },
  typeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  scheduleSection: {
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  exercisesSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    marginBottom: 16,
  },
  emptyCard: {
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  exerciseCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  exerciseHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  exerciseNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseNumberText: {
    fontSize: 16,
    fontWeight: "700",
  },
  exerciseName: {
    flex: 1,
  },
  exerciseDescription: {
    marginBottom: 12,
    opacity: 0.8,
  },
  exerciseDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  actionsSection: {
    gap: 12,
  },
  deleteButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  bottomPadding: {
    height: 32,
  },
});
