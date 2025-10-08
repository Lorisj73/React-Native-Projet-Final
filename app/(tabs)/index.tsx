import { StyleSheet, Pressable, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { ColdStreakDisplay } from "@/components/cold-streak-display";
import { CheatPopup } from "@/components/cheat-popup";
import { useWorkoutSession } from "@/hooks/workout";
import { useMemo, useState, useEffect } from "react";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";

export default function HomeScreen() {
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
    exercises,
    completedExercisesCount,
    totalExercises,
    restartSession,
    stopSession,
    streak,
    countdownRemaining,
    isPhoneMoving,
    cheatCount,
    cheatMessage,
    isCurrentlyCheating,
    antiCheatActive,
    delayActive,
    getCheatStats,
    coldStreakPoints,
    coldStreakConsecutiveDays,
    coldStreakCanRestore,
    coldStreakDaysUntilNext,
    restoreStreak,
    showCheatPopup,
    pendingCheat,
    pauseWorkout,
    resumeWorkout,
    handleCheatUseFreeze,
    handleCheatResetStreak,
    closeCheatPopup,
    resetStreak,
    currentExercise,
  } = useWorkoutSession();

  // Refresh trigger for calendar when workout is completed
  const [calendarRefresh, setCalendarRefresh] = useState(0);

  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";

  const primaryTimerText = useMemo(() => {
    if (phase === "countdown") return String(countdownRemaining);
    if (phase === "active") {
      if (currentExercise.mode === "time" && currentExercise.timePerSet) {
        const remaining = Math.max(0, currentExercise.timePerSet - activeSeconds);
        return formatSeconds(remaining);
      }
      return formatSeconds(activeSeconds);
    }
    if (phase === "rest" || phase === "longRest")
      return formatSeconds(restSecondsRemaining);
    if (phase === "finished") return "Completed";
    return "00:00";
  }, [phase, countdownRemaining, activeSeconds, restSecondsRemaining, currentExercise]);

  // Refresh calendar when workout is finished
  useMemo(() => {
    if (phase === "finished") {
      setCalendarRefresh(prev => prev + 1);
    }
  }, [phase]);

  // Pause workout when cheat popup appears
  useEffect(() => {
    if (showCheatPopup && phase !== "paused") {
      pauseWorkout();
    }
  }, [showCheatPopup, phase, pauseWorkout]);

  // Handle cheat popup actions
  const handleCheatFreeze = async () => {
    const success = await handleCheatUseFreeze();
    if (success) {
      setTimeout(() => resumeWorkout(), 100); // Small delay to ensure popup closes first
    }
  };

  const handleCheatReset = async () => {
    const success = await handleCheatResetStreak();
    if (success) {
      await resetStreak(); // Reset streak to 0
      setTimeout(() => resumeWorkout(), 100); // Small delay to ensure popup closes first
    }
  };

  return (
    <ThemedView style={styles.container}>
      <View style={styles.card}>
        {phase !== "idle" && phase !== "finished" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop session"
            onPress={stopSession}
            style={styles.stopButton}
          >
            <ThemedText style={styles.stopButtonText}>Stop</ThemedText>
          </Pressable>
        )}
        <View style={styles.streakContainer}>
          <ThemedText type="muted" style={styles.streak}>
            Streak: {streak} 🔥
          </ThemedText>
          <ColdStreakDisplay
            points={coldStreakPoints}
            daysUntilNext={coldStreakDaysUntilNext}
          />
          {cheatCount > 0 && (
            <ThemedText style={styles.cheatCountInline}>
              📊 {cheatCount}
            </ThemedText>
          )}
          {coldStreakCanRestore && streak === 0 && (
            <Pressable
              onPress={restoreStreak}
              style={styles.restoreStreakButton}
            >
              <ThemedText style={styles.restoreStreakText}>
                ❄️ Restore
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
                          borderColor: scheme === "dark" ? "#fafafa" : "#0f172a",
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
              ⏸️ Paused
            </ThemedText>
          </View>
        )}

        {(phase === "countdown" || phase === "active" || phase === "rest" || phase === "longRest" || phase === "finished") && (
          <View style={styles.timerContainer}>
            <ThemedText type="large" style={styles.timer}>
              {primaryTimerText}
            </ThemedText>
            {phase === "active" && currentExercise.mode === "time" && currentExercise.timePerSet && (
              <View style={styles.progressSection}>
                <View style={[styles.progressBar, { backgroundColor: scheme === "dark" ? "#333" : "#e0e0e0" }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(100, (activeSeconds / currentExercise.timePerSet) * 100)}%`,
                        backgroundColor: activeSeconds >= currentExercise.timePerSet ? "#22c55e" : "#3b82f6",
                      },
                    ]}
                  />
                </View>
                <ThemedText type="small" style={styles.progressText}>
                  {formatSeconds(activeSeconds)} / {formatSeconds(currentExercise.timePerSet)}
                </ThemedText>
              </View>
            )}
          </View>
        )}

        {phase === "active" && (
          <View style={styles.subtitleContainer}>
            <ThemedText type="muted" style={styles.subtitle}>
              Set {currentSet} of {totalSets}
            </ThemedText>
            {currentExercise.mode === "repetition" && (
              <ThemedText type="small" style={styles.exerciseModeHint}>
                Complete when ready
              </ThemedText>
            )}
          </View>
        )}

        {/* Anti-Cheat Detection Status */}
        {antiCheatActive && (phase === "active" || phase === "countdown") && (
          <View style={styles.antiCheatContainer}>
            <View style={styles.cheatStatus}>
              <View style={[
                styles.cheatIndicator,
                !delayActive ? styles.cheatIndicatorWaiting :
                isCurrentlyCheating ? styles.cheatIndicatorActive : styles.cheatIndicatorNormal
              ]} />
              {cheatCount > 0 && (
                <ThemedText type="small" style={styles.cheatCountText}>
                  {cheatCount}
                </ThemedText>
              )}
            </View>
          </View>
        )}



        {/* Cheat Statistics - Show when workout is finished */}
        {phase === "finished" && cheatCount > 0 && (
          <View style={styles.cheatSummary}>
            <ThemedText type="small" style={styles.cheatSummaryTitle}>
              📊 {cheatCount} • {getCheatStats().motionCheats}M • {getCheatStats().appBackgroundCheats}B
            </ThemedText>
          </View>
        )}

        {/* Progress list déplacée en haut - supprimée ici */}

        <View style={styles.buttonsRow}>
          {phase === "idle" && (
            <ActionButton label="Start" onPress={startSession} variant="primary" />
          )}

          {phase === "active" && canCompleteSet && (
            <ActionButton
              label="Continue"
              onPress={continueSet}
              variant="primary"
            />
          )}

          {phase === "finished" && (
            <ActionButton
              label="Restart"
              onPress={restartSession}
              variant="secondary"
            />
          )}
        </View>



        {/* Workout Calendar - Show when not actively working out */}
        {phase === "idle" && (
          <View style={styles.calendarSection}>
            <WorkoutCalendar colorScheme={scheme} refreshTrigger={calendarRefresh} />
          </View>
        )}

        {/* Cheat Popup */}
        <CheatPopup
          visible={showCheatPopup}
          cheatType={pendingCheat?.type || 'motion'}
          canUseFreeze={coldStreakCanRestore}
          onUseFreeze={handleCheatFreeze}
          onResetStreak={handleCheatReset}
          onClose={closeCheatPopup}
        />
      </View>
    </ThemedView>
  );
}

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
};

const ActionButton = ({ label, onPress, variant = "primary" }: ActionButtonProps) => {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        if (process.env.EXPO_OS === "ios") {
          void impactAsync(
            variant === "primary"
              ? ImpactFeedbackStyle.Medium
              : ImpactFeedbackStyle.Light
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
  antiCheatContainer: {
    alignItems: "center",
  },
  cheatStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cheatIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  cheatIndicatorActive: {
    backgroundColor: "#ef4444",
  },
  cheatIndicatorNormal: {
    backgroundColor: "#22c55e",
  },
  cheatIndicatorWaiting: {
    backgroundColor: "#f59e0b",
  },
  cheatCountText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#ef4444",
  },
  cheatSummary: {
    alignItems: "center",
  },
  cheatSummaryTitle: {
    color: "#ef4444",
    fontSize: 11,
    fontWeight: "600",
  },
  cheatCountInline: {
    fontSize: 11,
    fontWeight: "600",
    color: "#ef4444",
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

});
