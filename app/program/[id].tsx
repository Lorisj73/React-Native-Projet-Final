import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
    deleteSession,
    getProgramById,
    getSessionsByProgram,
    type Program,
    type Session,
} from "@/services/database";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    View,
} from "react-native";

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [program, setProgram] = useState<Program | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const colors = useSemanticColors();

  const loadData = useCallback(async () => {
    if (!id) return;

    try {
      const programId = Number.parseInt(id);
      const [programData, sessionsData] = await Promise.all([
        getProgramById(programId),
        getSessionsByProgram(programId),
      ]);

      setProgram(programData);
      setSessions(sessionsData);
    } catch (error) {
      console.error('Failed to load program:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const handleDeleteSession = useCallback(async (sessionId: number) => {
    try {
      await deleteSession(sessionId);
      await loadData();
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  }, [loadData]);

  const renderSession = useCallback(
    ({ item }: { item: Session }) => (
      <View
        style={[
          styles.sessionCard,
          { backgroundColor: colors.cardBackground, borderColor: colors.borderColor },
        ]}
      >
        <View style={styles.sessionContent}>
          <View style={styles.sessionHeader}>
            <ThemedText type="defaultSemiBold">{item.name}</ThemedText>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: colors.primary + '20' },
              ]}
            >
              <ThemedText style={[styles.typeText, { color: colors.primary }]}>
                {item.type.toUpperCase()}
              </ThemedText>
            </View>
          </View>

          {item.scheduled_date && (
            <ThemedText type="small" style={styles.scheduleText}>
              📅 {new Date(item.scheduled_date).toLocaleDateString()}
              {item.scheduled_time && ` à ${item.scheduled_time}`}
            </ThemedText>
          )}

          {item.recurrence && (
            <ThemedText type="small" style={styles.recurrence}>
              🔄 {item.recurrence}
            </ThemedText>
          )}
        </View>

        <Pressable
          onPress={() => handleDeleteSession(item.id)}
          style={[styles.deleteButton, { backgroundColor: colors.destructive }]}
        >
          <ThemedText style={{ color: colors.destructiveForeground }}>✕</ThemedText>
        </Pressable>
      </View>
    ),
    [colors, handleDeleteSession]
  );

  if (loading) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  if (!program) {
    return (
      <ThemedView style={styles.centerContainer}>
        <ThemedText>Programme introuvable</ThemedText>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <ThemedText style={{ color: colors.primary }}>← Retour</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <ThemedText>← Retour</ThemedText>
        </Pressable>

        <ThemedText type="title">{program.name}</ThemedText>

        {program.description && (
          <ThemedText type="small" style={styles.description}>
            {program.description}
          </ThemedText>
        )}

        <Link href={`/session/new?programId=${program.id}`} asChild>
          <Pressable style={[styles.addButton, { backgroundColor: colors.primary }]}>
            <ThemedText style={[styles.addButtonText, { color: colors.primaryForeground }]}>
              + Ajouter une séance
            </ThemedText>
          </Pressable>
        </Link>
      </View>

      {sessions.length === 0 ? (
        <View style={styles.emptyState}>
          <ThemedText type="muted">Aucune séance dans ce programme</ThemedText>
          <ThemedText type="small" style={styles.emptyHint}>
            Ajoutez votre première séance d'entraînement
          </ThemedText>
        </View>
      ) : (
        <FlatList
          data={sessions}
          renderItem={renderSession}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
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
    padding: 32,
  },
  header: {
    padding: 16,
    paddingTop: 60,
    gap: 8,
  },
  backButton: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  backLink: {
    marginTop: 16,
  },
  description: {
    marginTop: 4,
    marginBottom: 12,
  },
  addButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  addButtonText: {
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  sessionContent: {
    flex: 1,
    padding: 16,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  scheduleText: {
    marginTop: 4,
  },
  recurrence: {
    marginTop: 2,
  },
  deleteButton: {
    width: 48,
    alignSelf: 'stretch',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyHint: {
    marginTop: 8,
    textAlign: 'center',
  },
});
