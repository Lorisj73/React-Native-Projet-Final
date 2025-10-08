import { StyleSheet, View, ScrollView, Pressable } from 'react-native';
import { ThemedText } from './themed-text';
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEY_PREFIX } from '@/hooks/workout/types';
import { impactAsync, ImpactFeedbackStyle } from 'expo-haptics';
import { useRestDaySettings } from '@/hooks/use-rest-day-settings';

interface CalendarDay {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  completed: boolean;
  isToday: boolean;
  isRestDay: boolean;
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

  // Rest day settings
  const restDaySettings = useRestDaySettings();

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

      days.push({
        date,
        dayOfMonth: day,
        completed,
        isToday: date === today,
        isRestDay: restDaySettings.settings.isEnabled && restDaySettings.isRestDay(date),
      });
    }

    setCalendarData(days);
    setIsLoading(false);
  }, []);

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
    restDay: colorScheme === 'dark' ? '#444444' : '#e0e0e0',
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
          Loading...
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
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => (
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

              const backgroundColor = day.completed
                ? colors.completed
                : day.isRestDay
                  ? colors.restDay
                  : colors.empty;

              const textColor = day.completed
                ? (colorScheme === 'dark' ? '#000000' : '#ffffff')
                : day.isRestDay
                  ? colors.text
                  : colors.textMuted;

              const borderColor = day.isToday
                ? colors.today
                : colors.border;

              return (
                <View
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
                </View>
              );
            })}
          </View>
        ))}
      </View>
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
});
