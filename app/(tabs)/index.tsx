import { ColdStreakDisplay } from "@/components/cold-streak-display";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { WorkoutHistoryModal } from "@/components/workout-history-modal";
import { useRepDetection } from "@/hooks/sensors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTodaySessions } from "@/hooks/use-today-sessions";
import { useWorkoutSession } from "@/hooks/workout";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";

export default function HomeScreen() {
  const todaySessions = useTodaySessions();

  // Refresh today's sessions when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      todaySessions.refresh();
    }, [todaySessions.refresh]),
  );

  const {
    phase,
    displayTitle,
    activeSeconds,
    restSecondsRemaining,
    currentSet,
    totalSets,
    canCompleteSet,
    startSession,
    continueSet,
    skipRest,
    exercises,
    completedExercisesCount,
    totalExercises,
    restartSession,
    stopSession,
    streak,
    countdownRemaining,
    comments,
    setGlobalComment,
    setExerciseComment,
    summary,
    coldStreakPoints,
    coldStreakConsecutiveDays,
    coldStreakCanRestore,
    coldStreakDaysUntilNext,
    restoreStreak,
    currentExercise,
    sessionType,
    currentReps,
    targetReps,
    incrementReps,
  } = useWorkoutSession({
    exercises: todaySessions.selectedSession?.exercises,
    sessionType: todaySessions.selectedSession?.type,
    sessionId: todaySessions.selectedSession?.id,
  });

  // Auto-detect reps via accelerometer for EMOM mode
  const repDetection = useRepDetection(
    {
      threshold: 15, // m/s² - adjust based on exercise intensity
      cooldownMs: 500, // Minimum 500ms between reps
    },
    incrementReps, // Automatically increment reps on detection
  );

  // Start/stop rep detection based on session type and phase
  useFocusEffect(
    useCallback(() => {
      if (sessionType === "emom" && phase === "active") {
        repDetection.startListening();
      } else {
        repDetection.stopListening();
      }

      // Cleanup on unmount or when leaving screen
      return () => {
        repDetection.stopListening();
      };
    }, [
      sessionType,
      phase,
      repDetection.startListening,
      repDetection.stopListening,
    ]),
  );

  // Refresh trigger for calendar when workout is completed
  const [calendarRefresh, setCalendarRefresh] = useState(0);

  // Modal state for session selection
  const [showSessionModal, setShowSessionModal] = useState(false);

  // Modal state for workout history
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  // Handle session start with automatic selection/modal
  const handleStartSession = () => {
    // If multiple sessions today, show modal to choose
    if (todaySessions.sessions.length > 1) {
      setShowSessionModal(true);
    } else {
      // If one or zero sessions, start directly
      // (zero sessions will use default exercises via customExercises=undefined)
      startSession();
    }
  };

  // Start session after selecting from modal
  const startWithSelectedSession = (sessionId: number) => {
    todaySessions.setSelectedSessionId(sessionId);
    setShowSessionModal(false);
    // Small delay to let state update propagate
    setTimeout(() => startSession(), 100);
  };

  const primaryTimerText = useMemo(() => {
    if (phase === "countdown") return String(countdownRemaining);
    if (phase === "active") {
      if (currentExercise.mode === "time" && currentExercise.timePerSet) {
        const remaining = Math.max(
          0,
          currentExercise.timePerSet - activeSeconds,
        );
        return formatSeconds(remaining);
      }
      return formatSeconds(activeSeconds);
    }
    if (phase === "rest" || phase === "longRest")
      return formatSeconds(restSecondsRemaining);
    if (phase === "finished") return "Terminé";
    return "00:00";
  }, [
    phase,
    countdownRemaining,
    activeSeconds,
    restSecondsRemaining,
    currentExercise,
  ]);

  // Refresh calendar when workout is finished
  useMemo(() => {
    if (phase === "finished") {
      setCalendarRefresh((prev) => prev + 1);
    }
  }, [phase]);

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.card}
        keyboardShouldPersistTaps="handled"
      >
        {phase !== "idle" && phase !== "finished" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Arrêter la séance"
            onPress={stopSession}
            style={styles.stopButton}
          >
            <ThemedText style={styles.stopButtonText}>Arrêter</ThemedText>
          </Pressable>
        )}

        {/* History Button - Show only when idle */}
        {phase === "idle" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voir l'historique"
            onPress={() => {
              if (process.env.EXPO_OS === "ios") {
                void impactAsync(ImpactFeedbackStyle.Light);
              }
              setShowHistoryModal(true);
            }}
            style={[
              styles.historyButton,
              { borderColor: scheme === "dark" ? "#404040" : "#e2e8f0" },
            ]}
          >
            <ThemedText style={styles.historyButtonText}>
              📊 Historique
            </ThemedText>
          </Pressable>
        )}

        {/* Today's Sessions Selector */}
        {phase === "idle" && todaySessions.sessions.length > 0 && (
          <View style={styles.sessionSelector}>
            <ThemedText type="defaultSemiBold" style={styles.selectorLabel}>
              Séances d'aujourd'hui
            </ThemedText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.sessionScrollView}
            >
              {todaySessions.sessions.map((session) => (
                <Pressable
                  key={session.id}
                  style={[
                    styles.sessionPill,
                    {
                      backgroundColor:
                        todaySessions.selectedSessionId === session.id
                          ? scheme === "dark"
                            ? "#3b82f6"
                            : "#2563eb"
                          : scheme === "dark"
                            ? "#262626"
                            : "#f1f5f9",
                      borderColor:
                        todaySessions.selectedSessionId === session.id
                          ? scheme === "dark"
                            ? "#60a5fa"
                            : "#3b82f6"
                          : scheme === "dark"
                            ? "#404040"
                            : "#e2e8f0",
                    },
                  ]}
                  onPress={() => todaySessions.setSelectedSessionId(session.id)}
                >
                  <ThemedText
                    type="small"
                    style={[
                      styles.sessionPillText,
                      {
                        color:
                          todaySessions.selectedSessionId === session.id
                            ? "#ffffff"
                            : scheme === "dark"
                              ? "#fafafa"
                              : "#0f172a",
                      },
                    ]}
                  >
                    {session.name}
                  </ThemedText>
                  <View
                    style={[
                      styles.typeBadge,
                      {
                        backgroundColor:
                          todaySessions.selectedSessionId === session.id
                            ? "rgba(255,255,255,0.2)"
                            : scheme === "dark"
                              ? "#3b82f6" + "20"
                              : "#2563eb" + "20",
                      },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.typeBadgeText,
                        {
                          color:
                            todaySessions.selectedSessionId === session.id
                              ? "#ffffff"
                              : scheme === "dark"
                                ? "#60a5fa"
                                : "#2563eb",
                        },
                      ]}
                    >
                      {session.type.toUpperCase()}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.streakContainer}>
          <ThemedText type="muted" style={styles.streak}>
            Série: {streak} 🔥
          </ThemedText>
          <ColdStreakDisplay
            points={coldStreakPoints}
            daysUntilNext={coldStreakDaysUntilNext}
          />
          {coldStreakCanRestore && streak === 0 && (
            <Pressable
              onPress={restoreStreak}
              style={styles.restoreStreakButton}
            >
              <ThemedText style={styles.restoreStreakText}>
                ❄️ Restaurer
              </ThemedText>
            </Pressable>
          )}
        </View>
        {/* Progression exercices en ligne (top) */}
        {(phase === "rest" || phase === "longRest" || phase === "finished") && (
          <View style={styles.progressTopRow}>
            {exercises.map((ex) => {
              // using outer scheme
              const baseBg = scheme === "dark" ? "#262626" : "#f1f5f9";
              const doneBg = scheme === "dark" ? "#15803d" : "#22c55e";
              const currentBg = scheme === "dark" ? "#fafafa" : "#0f172a";
              const nextBg = scheme === "dark" ? "#334155" : "#e2e8f0";
              const isNext =
                phase === "longRest" &&
                completedExercisesCount < totalExercises &&
                !ex.done &&
                !ex.current &&
                ex.index === completedExercisesCount;
              const textColor = ex.current
                ? scheme === "dark"
                  ? "#0a0a0a"
                  : "#f8fafc"
                : scheme === "dark"
                  ? "#fafafa"
                  : "#0f172a";
              return (
                <View
                  key={ex.index}
                  style={[
                    styles.progressPill,
                    { backgroundColor: baseBg },
                    ex.done ? { backgroundColor: doneBg } : undefined,
                    ex.current ? { backgroundColor: currentBg } : undefined,
                    isNext
                      ? {
                          backgroundColor: nextBg,
                          borderWidth: 1,
                          borderColor:
                            scheme === "dark" ? "#fafafa" : "#0f172a",
                        }
                      : undefined,
                  ]}
                >
                  <ThemedText
                    type={ex.current ? "defaultSemiBold" : "small"}
                    style={[styles.progressPillText, { color: textColor }]}
                  >
                    {ex.name}
                  </ThemedText>
                </View>
              );
            })}
          </View>
        )}
        <ThemedText type="title" style={styles.title}>
          {displayTitle}
        </ThemedText>

        {phase === "paused" && (
          <View style={styles.pausedIndicator}>
            <ThemedText type="small" style={styles.pausedText}>
              ⏸️ En pause
            </ThemedText>
          </View>
        )}

        {(phase === "countdown" ||
          phase === "active" ||
          phase === "rest" ||
          phase === "longRest" ||
          phase === "finished") && (
          <View style={styles.timerContainer}>
            <ThemedText type="large" style={styles.timer}>
              {primaryTimerText}
            </ThemedText>
            {phase === "active" &&
              currentExercise.mode === "time" &&
              currentExercise.timePerSet && (
                <View style={styles.progressSection}>
                  <View
                    style={[
                      styles.progressBar,
                      {
                        backgroundColor: scheme === "dark" ? "#333" : "#e0e0e0",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.min(100, (activeSeconds / currentExercise.timePerSet) * 100)}%`,
                          backgroundColor:
                            activeSeconds >= currentExercise.timePerSet
                              ? "#22c55e"
                              : "#3b82f6",
                        },
                      ]}
                    />
                  </View>
                  <ThemedText type="small" style={styles.progressText}>
                    {formatSeconds(activeSeconds)} /{" "}
                    {formatSeconds(currentExercise.timePerSet)}
                  </ThemedText>
                </View>
              )}
            {phase === "active" && currentExercise.mode === "repetition" && (
              <View style={styles.repCounterContainer}>
                <Pressable
                  style={[
                    styles.repIncrementButton,
                    {
                      backgroundColor:
                        scheme === "dark" ? "#3b82f6" : "#2563eb",
                    },
                  ]}
                  onPress={incrementReps}
                >
                  <ThemedText style={styles.repButtonText}>
                    {currentReps}
                  </ThemedText>
                  <ThemedText style={styles.repButtonSubtext}>
                    / {targetReps}
                  </ThemedText>
                </Pressable>
                {sessionType === "emom" && repDetection.isListening ? (
                  <View style={styles.autoDetectIndicator}>
                    <ThemedText type="small" style={styles.autoDetectText}>
                      📱 Détection automatique active
                    </ThemedText>
                    <ThemedText type="small" style={styles.autoDetectSubtext}>
                      Bougez le téléphone pour compter
                    </ThemedText>
                  </View>
                ) : (
                  <ThemedText type="small" style={styles.repHint}>
                    Appuyez pour compter
                  </ThemedText>
                )}
              </View>
            )}
          </View>
        )}

        {phase === "active" && (
          <View style={styles.subtitleContainer}>
            <ThemedText type="muted" style={styles.subtitle}>
              Série {currentSet} sur {totalSets}
            </ThemedText>
          </View>
        )}

        {/* Progress list déplacée en haut - supprimée ici */}

        <View style={styles.buttonsRow}>
          {phase === "idle" && (
            <ActionButton
              label="Commencer"
              onPress={handleStartSession}
              variant="primary"
            />
          )}

          {phase === "active" && canCompleteSet && (
            <ActionButton
              label="Continuer"
              onPress={continueSet}
              variant="primary"
            />
          )}

          {(phase === "rest" || phase === "longRest") && (
            <ActionButton
              label="Passer le repos"
              onPress={skipRest}
              variant="secondary"
            />
          )}

          {phase === "finished" && (
            <ActionButton
              label="Recommencer"
              onPress={restartSession}
              variant="secondary"
            />
          )}
        </View>

        {/* Workout Calendar - Show when not actively working out */}
        {phase === "idle" && (
          <View style={styles.calendarSection}>
            <WorkoutCalendar
              colorScheme={scheme}
              refreshTrigger={calendarRefresh}
            />
          </View>
        )}

        {phase === "finished" && (
          <View style={styles.summaryCard}>
            <ThemedText type="defaultSemiBold">Récapitulatif</ThemedText>
            <ThemedText type="small">
              Durée: {formatSeconds(summary.sessionDurationSeconds)}
            </ThemedText>
            <ThemedText type="small">
              Temps actif: {formatSeconds(summary.activeSecondsTotal)}
            </ThemedText>
            <ThemedText type="small">
              Exercices: {summary.completedExercises}/{summary.totalExercises}
            </ThemedText>
            <ThemedText type="small">
              Sets: {summary.completedSets}/{summary.totalSets}
            </ThemedText>
          </View>
        )}

        {phase === "finished" && (
          <View style={styles.commentsSection}>
            <ThemedText type="defaultSemiBold">Commentaires</ThemedText>
            <TextInput
              style={[
                styles.commentInput,
                scheme === "dark" ? styles.commentInputDark : undefined,
              ]}
              placeholder="Commentaire global"
              placeholderTextColor={scheme === "dark" ? "#9ca3af" : "#6b7280"}
              value={comments.globalComment}
              onChangeText={setGlobalComment}
              multiline
            />
            {exercises.map((ex) => (
              <View key={ex.index} style={styles.commentItem}>
                <ThemedText type="small" style={styles.commentLabel}>
                  {ex.name}
                </ThemedText>
                <TextInput
                  style={[
                    styles.commentInput,
                    scheme === "dark" ? styles.commentInputDark : undefined,
                  ]}
                  placeholder="Ton feedback sur cet exercice"
                  placeholderTextColor={
                    scheme === "dark" ? "#9ca3af" : "#6b7280"
                  }
                  value={comments.exerciseComments[String(ex.index)] ?? ""}
                  onChangeText={(text) => setExerciseComment(ex.index, text)}
                  multiline
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal de sélection de séance */}
      <Modal
        visible={showSessionModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowSessionModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowSessionModal(false)}
        >
          <Pressable
            style={[
              styles.modalContent,
              { backgroundColor: scheme === "dark" ? "#1a1a1a" : "#ffffff" },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText type="title" style={styles.modalTitle}>
              Choisir une séance
            </ThemedText>
            <ThemedText type="small" style={styles.modalSubtitle}>
              Plusieurs séances sont prévues aujourd'hui
            </ThemedText>

            <View style={styles.modalSessionList}>
              {todaySessions.sessions.map((session) => (
                <Pressable
                  key={session.id}
                  style={[
                    styles.modalSessionItem,
                    {
                      backgroundColor:
                        scheme === "dark" ? "#262626" : "#f1f5f9",
                      borderColor: scheme === "dark" ? "#404040" : "#e2e8f0",
                    },
                  ]}
                  onPress={() => {
                    if (process.env.EXPO_OS === "ios") {
                      void impactAsync(ImpactFeedbackStyle.Light);
                    }
                    startWithSelectedSession(session.id);
                  }}
                >
                  <View style={styles.modalSessionHeader}>
                    <ThemedText type="defaultSemiBold">
                      {session.name}
                    </ThemedText>
                    <View
                      style={[
                        styles.modalTypeBadge,
                        {
                          backgroundColor:
                            scheme === "dark"
                              ? "#3b82f6" + "30"
                              : "#2563eb" + "20",
                        },
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.modalTypeBadgeText,
                          { color: scheme === "dark" ? "#60a5fa" : "#2563eb" },
                        ]}
                      >
                        {session.type}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText type="small" style={styles.modalSessionExercises}>
                    {session.exercises.length} exercice
                    {session.exercises.length > 1 ? "s" : ""}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[
                styles.modalCancelButton,
                { borderColor: scheme === "dark" ? "#404040" : "#e2e8f0" },
              ]}
              onPress={() => setShowSessionModal(false)}
            >
              <ThemedText>Annuler</ThemedText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Workout History Modal */}
      <WorkoutHistoryModal
        visible={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        colorScheme={scheme}
      />
    </ThemedView>
  );
}

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
};

const ActionButton = ({
  label,
  onPress,
  variant = "primary",
}: ActionButtonProps) => {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (process.env.EXPO_OS === "ios") {
          void impactAsync(
            variant === "primary"
              ? ImpactFeedbackStyle.Medium
              : ImpactFeedbackStyle.Light,
          );
        }
        onPress();
      }}
      style={[
        styles.button,
        variant === "primary" ? styles.buttonPrimary : styles.buttonSecondary,
      ]}
    >
      <ThemedText
        style={[
          styles.buttonText,
          variant === "secondary" ? styles.buttonTextSecondary : undefined,
        ]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
};

function formatSeconds(total: number) {
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  card: {
    gap: 16,
    position: "relative",
    paddingTop: 48,
  },
  title: {
    textAlign: "center",
  },
  timerContainer: {
    alignItems: "center",
    gap: 12,
  },
  timer: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: "600",
    textAlign: "center",
  },
  progressSection: {
    width: "100%",
    alignItems: "center",
    gap: 8,
  },
  progressBar: {
    width: "80%",
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: "600",
    opacity: 0.7,
  },
  subtitleContainer: {
    alignItems: "center",
    gap: 4,
  },
  subtitle: {
    textAlign: "center",
  },
  exerciseModeHint: {
    fontSize: 11,
    fontStyle: "italic",
    opacity: 0.6,
  },
  progressTopRow: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "center",
    marginBottom: 12,
  },
  progressPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    marginHorizontal: 4,
    minWidth: 68,
    alignItems: "center",
  },
  progressPillText: {
    fontSize: 12,
  },
  buttonsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 120,
    alignItems: "center",
  },
  buttonPrimary: {
    backgroundColor: "#0f172a",
  },
  buttonSecondary: {
    backgroundColor: "#f1f5f9",
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#f8fafc",
  },
  buttonTextSecondary: {
    color: "#0f172a",
  },
  streak: {
    textAlign: "center",
  },
  stopButton: {
    position: "absolute",
    top: 4,
    left: "50%",
    transform: [{ translateX: -40 }],
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 28,
    backgroundColor: "rgba(0,0,0,0.08)",
    minWidth: 80,
    alignItems: "center",
  },
  stopButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#ef4444",
  },
  historyButton: {
    alignSelf: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  historyButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  pausedIndicator: {
    alignItems: "center",
    paddingVertical: 4,
  },
  pausedText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#f59e0b",
  },
  calendarSection: {
    marginTop: 20,
    marginHorizontal: -8,
  },

  summaryCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#0f172a10",
    gap: 4,
  },

  commentsSection: {
    marginTop: 12,
    gap: 8,
  },
  commentItem: {
    marginTop: 8,
    gap: 6,
  },
  commentLabel: {
    opacity: 0.8,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 48,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  commentInputDark: {
    borderColor: "#334155",
    color: "#e2e8f0",
    backgroundColor: "#0f172a",
  },

  sessionSelector: {
    marginBottom: 16,
    gap: 8,
  },
  selectorLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  sessionScrollView: {
    flexGrow: 0,
  },
  sessionPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1.5,
    gap: 6,
  },
  sessionPillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  streakContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  restoreStreakButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: "#3b82f6",
    borderRadius: 6,
  },
  restoreStreakText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "600",
  },

  repCounterContainer: {
    alignItems: "center",
    gap: 12,
    marginTop: 8,
  },
  repIncrementButton: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  repButtonText: {
    fontSize: 56,
    fontWeight: "700",
    color: "#ffffff",
    lineHeight: 60,
  },
  repButtonSubtext: {
    fontSize: 24,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.85)",
    marginTop: -4,
  },
  repHint: {
    fontSize: 13,
    opacity: 0.7,
    fontStyle: "italic",
  },
  autoDetectIndicator: {
    alignItems: "center",
    gap: 4,
  },
  autoDetectText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#22c55e",
  },
  autoDetectSubtext: {
    fontSize: 11,
    opacity: 0.6,
    fontStyle: "italic",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 24,
    marginBottom: 8,
  },
  modalSubtitle: {
    opacity: 0.7,
    marginBottom: 20,
  },
  modalSessionList: {
    gap: 12,
    marginBottom: 20,
  },
  modalSessionItem: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalSessionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  modalTypeBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  modalSessionExercises: {
    opacity: 0.7,
  },
  modalCancelButton: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
});
