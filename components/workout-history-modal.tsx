import { ThemedText } from "./themed-text";
import { ThemedView } from "./themed-view";
import { useSemanticColors } from "@/hooks/use-semantic-colors";
import {
  getAllWorkoutHistory,
  getWorkoutStats,
  type WorkoutHistory,
} from "@/services/database";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

interface WorkoutHistoryModalProps {
  visible: boolean;
  onClose: () => void;
  colorScheme: "light" | "dark";
}

interface WorkoutStats {
  totalWorkouts: number;
  totalDuration: number;
  totalActiveDuration: number;
  totalSets: number;
  averageDuration: number;
  currentStreak: number;
  longestStreak: number;
}

export function WorkoutHistoryModal({
  visible,
  onClose,
  colorScheme,
}: WorkoutHistoryModalProps) {
  const colors = useSemanticColors();
  const [history, setHistory] = useState<WorkoutHistory[]>([]);
  const [stats, setStats] = useState<WorkoutStats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [historyData, statsData] = await Promise.all([
        getAllWorkoutHistory(50), // Last 50 workouts
        getWorkoutStats(),
      ]);
      setHistory(historyData);
      setStats(statsData);
    } catch (error) {
      console.error("Failed to load workout history:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, loadData]);

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h${minutes}m`;
    }
    return `${minutes}m`;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString + "T00:00:00");
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const dateOnly = date.toDateString();
    const todayOnly = today.toDateString();
    const yesterdayOnly = yesterday.toDateString();

    if (dateOnly === todayOnly) return "Aujourd'hui";
    if (dateOnly === yesterdayOnly) return "Hier";

    return date.toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  };

  const formatTime = (timeString: string): string => {
    return timeString.substring(0, 5); // HH:MM
  };

  const renderHistoryItem = useCallback(
    ({ item }: { item: WorkoutHistory }) => (
      <View
        style={[
          styles.historyCard,
          {
            backgroundColor: colors.cardBackground,
            borderColor: colors.borderColor,
          },
        ]}
      >
        <View style={styles.historyHeader}>
          <View style={styles.historyDate}>
            <ThemedText type="defaultSemiBold">
              {formatDate(item.completed_date)}
            </ThemedText>
            <ThemedText type="small" style={{ color: colors.textSecondary }}>
              {formatTime(item.start_time)}
            </ThemedText>
          </View>
          <View
            style={[
              styles.durationBadge,
              { backgroundColor: colors.primary + "20" },
            ]}
          >
            <ThemedText
              type="small"
              style={[styles.durationText, { color: colors.primary }]}
            >
              ⏱️ {formatDuration(item.total_duration_seconds)}
            </ThemedText>
          </View>
        </View>

        <View style={styles.historyStats}>
          <View style={styles.statItem}>
            <ThemedText type="small" style={{ color: colors.textSecondary }}>
              Séries
            </ThemedText>
            <ThemedText type="defaultSemiBold">
              {item.total_sets_completed}
            </ThemedText>
          </View>
          <View style={styles.statItem}>
            <ThemedText type="small" style={{ color: colors.textSecondary }}>
              Actif
            </ThemedText>
            <ThemedText type="defaultSemiBold">
              {formatDuration(item.active_duration_seconds)}
            </ThemedText>
          </View>
        </View>
      </View>
    ),
    [colors]
  );

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable
          style={[
            styles.modalContent,
            {
              backgroundColor: colors.background,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <ThemedText type="title">Historique</ThemedText>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <ThemedText style={{ fontSize: 24 }}>×</ThemedText>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <>
              {/* Statistics Cards */}
              {stats && (
                <View style={styles.statsSection}>
                  <View style={styles.statsGrid}>
                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Total
                      </ThemedText>
                      <ThemedText type="subtitle">
                        {stats.totalWorkouts}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        séances
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Série actuelle
                      </ThemedText>
                      <ThemedText type="subtitle" style={{ color: colors.primary }}>
                        {stats.currentStreak} 🔥
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        jour{stats.currentStreak > 1 ? "s" : ""}
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Record
                      </ThemedText>
                      <ThemedText type="subtitle">
                        {stats.longestStreak} 🏆
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        jour{stats.longestStreak > 1 ? "s" : ""}
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Total
                      </ThemedText>
                      <ThemedText type="subtitle">
                        {stats.totalSets}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        séries
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Temps total
                      </ThemedText>
                      <ThemedText type="subtitle">
                        {formatDuration(stats.totalDuration)}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        d'entraînement
                      </ThemedText>
                    </View>

                    <View
                      style={[
                        styles.statCard,
                        {
                          backgroundColor: colors.cardBackground,
                          borderColor: colors.borderColor,
                        },
                      ]}
                    >
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        Moyenne
                      </ThemedText>
                      <ThemedText type="subtitle">
                        {formatDuration(stats.averageDuration)}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        style={{ color: colors.textSecondary }}
                      >
                        par séance
                      </ThemedText>
                    </View>
                  </View>
                </View>
              )}

              {/* History List */}
              <View style={styles.historySection}>
                <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
                  Dernières séances
                </ThemedText>

                {history.length === 0 ? (
                  <View style={styles.emptyState}>
                    <ThemedText
                      type="muted"
                      style={{ textAlign: "center" }}
                    >
                      Aucune séance enregistrée
                    </ThemedText>
                  </View>
                ) : (
                  <FlatList
                    data={history}
                    renderItem={renderHistoryItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.historyList}
                    showsVerticalScrollIndicator={false}
                  />
                )}
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    height: "90%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingTop: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#333",
  },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  statsSection: {
    padding: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: "30%",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
  historySection: {
    flex: 1,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    marginBottom: 12,
  },
  historyList: {
    gap: 12,
    paddingBottom: 20,
  },
  historyCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyDate: {
    gap: 4,
  },
  durationBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  durationText: {
    fontWeight: "600",
  },
  historyStats: {
    flexDirection: "row",
    gap: 24,
  },
  statItem: {
    gap: 4,
  },
  emptyState: {
    padding: 32,
    alignItems: "center",
  },
});
