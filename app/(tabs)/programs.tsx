import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import { Session, getAllSessions, deleteSession } from "@/services/database";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProgramsScreen() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const colors = useSemanticColors();
  const insets = useSafeAreaInsets();

  const loadSessions = useCallback(async () => {
    try {
      const data = await getAllSessions();
      setSessions(data);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSessions();
    }, [loadSessions])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSessions();
    setRefreshing(false);
  }, [loadSessions]);

  const handleDelete = useCallback(async (id: number) => {
    try {
      await deleteSession(id);
      await loadSessions();
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  }, [loadSessions]);

  const renderSession = useCallback(({ item }: { item: Session }) => {
    const scheduleText = item.scheduled_date && item.scheduled_time
      ? `${item.scheduled_date} à ${item.scheduled_time}`
      : item.scheduled_date 
      ? item.scheduled_date
      : "Non planifiée";
    
    const recurrenceText = item.recurrence && item.recurrence !== 'none' 
      ? ` • ${item.recurrence}` 
      : '';

    return (
      <View style={[styles.programCard, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
        <Link href={`/session/${item.id}`} asChild>
          <Pressable style={styles.programContent}>
            <View style={styles.sessionHeader}>
              <ThemedText type="defaultSemiBold">{item.name}</ThemedText>
              <View style={[styles.typeBadge, { backgroundColor: colors.primary + "20" }]}>
                <ThemedText style={[styles.typeBadgeText, { color: colors.primary }]}>
                  {item.type.toUpperCase()}
                </ThemedText>
              </View>
            </View>
            <ThemedText type="small" style={styles.scheduleInfo}>
              📅 {scheduleText}{recurrenceText}
            </ThemedText>
            <ThemedText type="muted" style={styles.date}>
              Créée le {new Date(item.created_at).toLocaleDateString()}
            </ThemedText>
          </Pressable>
        </Link>
        <Pressable
          onPress={() => handleDelete(item.id)}
          style={[styles.deleteButton, { backgroundColor: colors.destructive }]}
        >
          <ThemedText style={{ color: colors.destructiveForeground }}>✕</ThemedText>
        </Pressable>
      </View>
    );
  }, [colors, handleDelete]);

  return (
    <ThemedView style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 16, backgroundColor: colors.background }]}>
        <ThemedText type="title">Séances</ThemedText>
        <Link href="/program/new" asChild>
          <Pressable style={[styles.addButton, { backgroundColor: "#3b82f6" }]}>
            <ThemedText style={[styles.addButtonText, { color: "#ffffff" }]}>
              + Nouvelle
            </ThemedText>
          </Pressable>
        </Link>
      </View>

      {sessions.length === 0 ? (
        <View style={styles.emptyState}>
          <ThemedText type="muted">Aucune séance pour l'instant</ThemedText>
          <ThemedText type="small" style={styles.emptyHint}>
            Créez votre première séance d'entraînement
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  addButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  addButtonText: {
    fontWeight: '700',
    fontSize: 15,
  },
  listContent: {
    padding: 16,
    paddingTop: 0,
  },
  programCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  programContent: {
    flex: 1,
    padding: 16,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  scheduleInfo: {
    marginTop: 4,
    marginBottom: 4,
  },
  description: {
    marginTop: 4,
  },
  date: {
    marginTop: 8,
    fontSize: 12,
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
