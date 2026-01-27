import { useRestDaySettings } from '@/hooks/use-rest-day-settings';
import { STORAGE_KEY_PREFIX } from '@/hooks/workout/types';
import { getAllSessions, Session } from '@/services/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ThemedText } from './themed-text';

interface CalendarDay {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  completed: boolean;
  isToday: boolean;
  isRestDay: boolean;
  hasScheduledSession: boolean;
  sessions: Session[]; // Sessions planifiées ce jour
}

interface WorkoutCalendarProps {
  colorScheme?: 'light' | 'dark';
  refreshTrigger?: number; // To trigger refresh when workout is completed
}

/**
 * GitHub-style contribution calendar showing workout completion for the current month
 * Simple binary state: completed (green) or not completed (gray)
 */
export function WorkoutCalendar({ colorScheme = 'light', refreshTrigger }: WorkoutCalendarProps) {
  const [calendarData, setCalendarData] = useState<CalendarDay[]>([]);
  const [monthYear, setMonthYear] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<CalendarDay | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Rest day settings
  const restDaySettings = useRestDaySettings();

  // Calculate recurring dates for a session
  const getRecurringDates = useCallback((session: Session, monthStart: Date, monthEnd: Date): string[] => {
    if (!session.scheduled_date || !session.recurrence || session.recurrence === 'none') {
      return session.scheduled_date ? [session.scheduled_date] : [];
    }

    const dates: string[] = [];
    const startDate = new Date(session.scheduled_date);
    
    // Daily recurrence
    if (session.recurrence === 'daily') {
      let currentDate = new Date(Math.max(startDate.getTime(), monthStart.getTime()));
      while (currentDate <= monthEnd) {
        dates.push(currentDate.toISOString().split('T')[0]);
        currentDate.setDate(currentDate.getDate() + 1);
      }
      return dates;
    }

    // Weekly recurrence (specific day)
    const dayMap: Record<string, number> = {
      sunday: 0,
      monday: 1,
      tuesday: 2,
      wednesday: 3,
      thursday: 4,
      friday: 5,
      saturday: 6,
    };

    const targetDay = dayMap[session.recurrence];
    if (targetDay !== undefined) {
      let currentDate = new Date(Math.max(startDate.getTime(), monthStart.getTime()));
      
      // Move to first occurrence of target day
      while (currentDate.getDay() !== targetDay && currentDate <= monthEnd) {
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      // Add all occurrences of this day in the month
      while (currentDate <= monthEnd) {
        if (currentDate >= startDate) {
          dates.push(currentDate.toISOString().split('T')[0]);
        }
        currentDate.setDate(currentDate.getDate() + 7);
      }
    }

    return dates;
  }, []);

  // Get calendar data for specific month
  const generateCalendarData = useCallback(async (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();

    // Get first day of month and number of days
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();

    // Set month/year display
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    setMonthYear(`${monthNames[month]} ${year}`);

    // Load all scheduled sessions
    const allSessions = await getAllSessions();
    
    // Build a map of date -> sessions (including recurrence)
    const dateSessionsMap = new Map<string, Session[]>();
    
    for (const session of allSessions) {
      if (session.scheduled_date) {
        const recurringDates = getRecurringDates(session, firstDay, lastDay);
        for (const dateStr of recurringDates) {
          if (!dateSessionsMap.has(dateStr)) {
            dateSessionsMap.set(dateStr, []);
          }
          dateSessionsMap.get(dateStr)!.push(session);
        }
      }
    }

    // Generate calendar days
    const days: CalendarDay[] = [];
    const today = new Date().toISOString().split('T')[0];

    // Load completion data for each day
    for (let day = 1; day <= daysInMonth; day++) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const storageKey = `${STORAGE_KEY_PREFIX}${date}`;

      let completed = false;
      try {
        const data = await AsyncStorage.getItem(storageKey);
        completed = data !== null && JSON.parse(data).length > 0;
      } catch {
        completed = false;
      }

      const sessionsForDay = dateSessionsMap.get(date) || [];

      days.push({
        date,
        dayOfMonth: day,
        completed,
        isToday: date === today,
        isRestDay: restDaySettings.settings.isEnabled && restDaySettings.isRestDay(date),
        hasScheduledSession: sessionsForDay.length > 0,
        sessions: sessionsForDay,
      });
    }

    setCalendarData(days);
    setIsLoading(false);
  }, [restDaySettings, getRecurringDates]);

  // Navigation functions
  const goToPreviousMonth = useCallback(() => {
    if (process.env.EXPO_OS === "ios") {
      void impactAsync(ImpactFeedbackStyle.Light);
    }
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const goToNextMonth = useCallback(() => {
    const now = new Date();
    const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    // Don't allow going beyond current month
    if (nextMonth <= new Date(now.getFullYear(), now.getMonth(), 1)) {
      if (process.env.EXPO_OS === "ios") {
        void impactAsync(ImpactFeedbackStyle.Light);
      }
      setCurrentDate(nextMonth);
    }
  }, [currentDate]);

  // Check if we can navigate
  const canGoNext = useCallback(() => {
    const now = new Date();
    const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    return nextMonth <= new Date(now.getFullYear(), now.getMonth(), 1);
  }, [currentDate]);

  useEffect(() => {
    void generateCalendarData(currentDate);
  }, [generateCalendarData, currentDate, refreshTrigger, restDaySettings.settings.restDay, restDaySettings.settings.isEnabled]);

  // Minimalist black/white design
  const colors = {
    background: colorScheme === 'dark' ? '#000000' : '#ffffff',
    border: colorScheme === 'dark' ? '#333333' : '#e5e5e5',
    empty: colorScheme === 'dark' ? '#1a1a1a' : '#f8f8f8',
    completed: colorScheme === 'dark' ? '#ffffff' : '#000000',
    restDay: colorScheme === 'dark' ? '#8b0000' : '#ffcccc', // Rouge pour jour de repos
    scheduled: colorScheme === 'dark' ? '#1e3a8a' : '#dbeafe',
    today: colorScheme === 'dark' ? '#666666' : '#999999',
    text: colorScheme === 'dark' ? '#ffffff' : '#000000',
    textMuted: colorScheme === 'dark' ? '#888888' : '#666666',
    navButton: colorScheme === 'dark' ? '#333333' : '#f0f0f0',
    navButtonDisabled: colorScheme === 'dark' ? '#1a1a1a' : '#f8f8f8',
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <ThemedText type="small" style={{ color: colors.textMuted }}>
          Chargement...
        </ThemedText>
      </View>
    );
  }

  // Calculate grid layout (7 days per week)
  const weeks: CalendarDay[][] = [];
  let currentWeek: CalendarDay[] = [];

  // Add empty cells for days before month starts
  const firstDayOfWeek = new Date(calendarData[0]?.date || '').getDay();
  const startDay = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1; // Monday = 0

  for (let i = 0; i < startDay; i++) {
    currentWeek.push({
      date: '',
      dayOfMonth: 0,
      completed: false,
      isToday: false,
      isRestDay: false,
      hasScheduledSession: false,
      sessions: [],
    });
  }

  // Add actual month days
  for (const day of calendarData) {
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    currentWeek.push(day);
  }

  // Add remaining week
  if (currentWeek.length > 0) {
    // Fill remaining days with empty cells
    while (currentWeek.length < 7) {
      currentWeek.push({
        date: '',
        dayOfMonth: 0,
        completed: false,
        isToday: false,
        isRestDay: false,
        hasScheduledSession: false,
        sessions: [],
      });
    }
    weeks.push(currentWeek);
  }

  const completedDays = calendarData.filter(d => d.completed).length;
  const completionRate = calendarData.length > 0 ? Math.round((completedDays / calendarData.length) * 100) : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background, borderColor: colors.border }]}>
      {/* Navigation Header */}
      <View style={styles.header}>
        <Pressable
          onPress={goToPreviousMonth}
          style={[styles.navButton, { backgroundColor: colors.navButton, borderColor: colors.border }]}
        >
          <ThemedText style={[styles.navText, { color: colors.text }]}>‹</ThemedText>
        </Pressable>

        <View style={styles.titleContainer}>
          <ThemedText style={[styles.title, { color: colors.text }]}>
            {monthYear}
          </ThemedText>
          <ThemedText style={[styles.subtitle, { color: colors.textMuted }]}>
            {completionRate}% complete
          </ThemedText>
          {restDaySettings.settings.isEnabled && restDaySettings.getRestDayName() && (
            <ThemedText style={[styles.restDayInfo, { color: colors.textMuted }]}>
              Rest: {restDaySettings.DAYS_OF_WEEK.find(d => d.id === restDaySettings.settings.restDay)?.shortName}
            </ThemedText>
          )}
        </View>

        <Pressable
          onPress={goToNextMonth}
          disabled={!canGoNext()}
          style={[
            styles.navButton,
            {
              backgroundColor: canGoNext() ? colors.navButton : colors.navButtonDisabled,
              borderColor: colors.border,
              opacity: canGoNext() ? 1 : 0.5
            }
          ]}
        >
          <ThemedText style={[
            styles.navText,
            { color: canGoNext() ? colors.text : colors.textMuted }
          ]}>›</ThemedText>
        </Pressable>
      </View>

      {/* Day Labels */}
      <View style={styles.dayLabels}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((label, index) => (
          <View key={index} style={styles.dayLabelCell}>
            <ThemedText style={[styles.dayLabel, { color: colors.textMuted }]}>
              {label}
            </ThemedText>
          </View>
        ))}
      </View>

      {/* Calendar Grid */}
      <View style={styles.calendar}>
        {weeks.map((week, weekIndex) => (
          <View key={weekIndex} style={styles.week}>
            {week.map((day, dayIndex) => {
              if (day.dayOfMonth === 0) {
                return <View key={dayIndex} style={styles.dayCell} />;
              }

              const backgroundColor = day.isRestDay
                ? colors.restDay  // Priorité au jour de repos (rouge)
                : day.completed
                  ? colors.completed
                  : day.hasScheduledSession
                    ? colors.scheduled
                    : colors.empty;

              const textColor = day.isRestDay
                ? (colorScheme === 'dark' ? '#ffffff' : '#8b0000')  // Blanc ou rouge foncé
                : day.completed
                  ? (colorScheme === 'dark' ? '#000000' : '#ffffff')
                  : day.hasScheduledSession
                    ? (colorScheme === 'dark' ? '#60a5fa' : '#2563eb')
                    : colors.textMuted;

              const borderColor = day.isToday
                ? colors.today
                : colors.border;

              return (
                <Pressable
                  key={dayIndex}
                  style={[
                    styles.dayCell,
                    styles.daySquare,
                    {
                      backgroundColor,
                      borderColor,
                      borderWidth: day.isToday ? 2 : 1,
                    }
                  ]}
                  onPress={() => {
                    if (day.hasScheduledSession) {
                      setSelectedDay(day);
                      setShowModal(true);
                      if (process.env.EXPO_OS === "ios") {
                        void impactAsync(ImpactFeedbackStyle.Light);
                      }
                    }
                  }}
                >
                  <ThemedText
                    style={[
                      styles.dayNumber,
                      {
                        color: textColor,
                        fontWeight: day.isToday ? '600' : '400',
                      }
                    ]}
                  >
                    {day.dayOfMonth}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Session Details Modal */}
      <Modal
        visible={showModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable 
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <Pressable 
            style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <ThemedText type="title" style={styles.modalTitle}>
                Séances du {selectedDay?.date ? new Date(selectedDay.date + 'T00:00:00').toLocaleDateString('fr-FR', { 
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric' 
                }) : ''}
              </ThemedText>
              <Pressable onPress={() => setShowModal(false)} style={styles.closeButton}>
                <ThemedText style={styles.closeButtonText}>✕</ThemedText>
              </Pressable>
            </View>

            <ScrollView style={styles.modalScroll}>
              {selectedDay?.sessions.map((session, index) => (
                <View 
                  key={session.id}
                  style={[
                    styles.sessionCard,
                    { 
                      backgroundColor: colorScheme === 'dark' ? '#1a1a1a' : '#f8f8f8',
                      borderColor: colors.border,
                    }
                  ]}
                >
                  <View style={styles.sessionCardHeader}>
                    <ThemedText type="defaultSemiBold" style={styles.sessionName}>
                      {session.name}
                    </ThemedText>
                    <View style={[styles.sessionTypeBadge, { backgroundColor: colors.scheduled }]}>
                      <ThemedText style={[styles.sessionTypeText, { 
                        color: colorScheme === 'dark' ? '#60a5fa' : '#2563eb' 
                      }]}>
                        {session.type.toUpperCase()}
                      </ThemedText>
                    </View>
                  </View>
                  
                  {session.scheduled_time && (
                    <ThemedText type="small" style={styles.sessionTime}>
                      🕐 {session.scheduled_time}
                    </ThemedText>
                  )}
                  
                  {session.recurrence && session.recurrence !== 'none' && (
                    <ThemedText type="small" style={styles.sessionRecurrence}>
                      🔄 {session.recurrence === 'daily' ? 'Tous les jours' : 
                         session.recurrence.charAt(0).toUpperCase() + session.recurrence.slice(1)}
                    </ThemedText>
                  )}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  navButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navText: {
    fontSize: 18,
    fontWeight: '500',
  },
  titleContainer: {
    alignItems: 'center',
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '400',
  },
  restDayInfo: {
    fontSize: 10,
    fontWeight: '500',
  },
  dayLabels: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  dayLabelCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
  calendar: {
    gap: 2,
  },
  week: {
    flexDirection: 'row',
    gap: 2,
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    minHeight: 28,
  },
  daySquare: {
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  dayNumber: {
    fontSize: 10,
    textAlign: 'center',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    flex: 1,
    fontSize: 18,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  closeButtonText: {
    fontSize: 20,
    color: '#ffffff',
  },
  modalScroll: {
    padding: 16,
  },
  sessionCard: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    gap: 8,
  },
  sessionCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sessionName: {
    flex: 1,
    fontSize: 16,
  },
  sessionTypeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sessionTypeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sessionTime: {
    fontSize: 13,
  },
  sessionRecurrence: {
    fontSize: 13,
  },
});
