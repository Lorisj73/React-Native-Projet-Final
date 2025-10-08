import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { useSemanticColors } from '@/hooks/use-semantic-colors';
import { HapticPressable } from '@/components/haptic-pressable';
import { ImpactFeedbackStyle } from 'expo-haptics';

interface TimePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (hour: number, minute: number) => void;
  initialHour: number;
  initialMinute: number;
  title?: string;
}

export function TimePickerModal({
  visible,
  onClose,
  onConfirm,
  initialHour,
  initialMinute,
  title = "Select Time",
}: TimePickerModalProps) {
  const [selectedHour, setSelectedHour] = useState(initialHour);
  const [selectedMinute, setSelectedMinute] = useState(initialMinute);

  const {
    background,
    textPrimary,
    textSecondary,
    cardBackground,
    borderColor,
    primary,
    primaryForeground,
  } = useSemanticColors();

  const handleConfirm = useCallback(() => {
    onConfirm(selectedHour, selectedMinute);
    onClose();
  }, [selectedHour, selectedMinute, onConfirm, onClose]);

  const handleCancel = useCallback(() => {
    setSelectedHour(initialHour);
    setSelectedMinute(initialMinute);
    onClose();
  }, [initialHour, initialMinute, onClose]);

  const formatNumber = (num: number) => num.toString().padStart(2, '0');

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5); // 0, 5, 10, ..., 55

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleCancel} />
        <View style={[styles.modal, { backgroundColor: cardBackground, borderColor }]}>
          <Text style={[styles.title, { color: textPrimary }]}>
            {title}
          </Text>

          <View style={styles.pickersContainer}>
            {/* Hour Picker */}
            <View style={styles.pickerColumn}>
              <Text style={[styles.pickerLabel, { color: textSecondary }]}>
                Hour
              </Text>
              <ScrollView
                style={[styles.picker, { borderColor }]}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.pickerContent}
              >
                {hours.map((hour) => (
                  <HapticPressable
                    key={hour}
                    hapticStyle={ImpactFeedbackStyle.Light}
                    onPress={() => setSelectedHour(hour)}
                    style={[
                      styles.pickerItem,
                      selectedHour === hour && {
                        backgroundColor: primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        { color: selectedHour === hour ? primaryForeground : textPrimary },
                      ]}
                    >
                      {formatNumber(hour)}
                    </Text>
                  </HapticPressable>
                ))}
              </ScrollView>
            </View>

            {/* Separator */}
            <View style={styles.separator}>
              <Text style={[styles.separatorText, { color: textPrimary }]}>
                :
              </Text>
            </View>

            {/* Minute Picker */}
            <View style={styles.pickerColumn}>
              <Text style={[styles.pickerLabel, { color: textSecondary }]}>
                Minute
              </Text>
              <ScrollView
                style={[styles.picker, { borderColor }]}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.pickerContent}
              >
                {minutes.map((minute) => (
                  <HapticPressable
                    key={minute}
                    hapticStyle={ImpactFeedbackStyle.Light}
                    onPress={() => setSelectedMinute(minute)}
                    style={[
                      styles.pickerItem,
                      selectedMinute === minute && {
                        backgroundColor: primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        { color: selectedMinute === minute ? primaryForeground : textPrimary },
                      ]}
                    >
                      {formatNumber(minute)}
                    </Text>
                  </HapticPressable>
                ))}
              </ScrollView>
            </View>
          </View>

          {/* Preview */}
          <View style={styles.preview}>
            <Text style={[styles.previewLabel, { color: textSecondary }]}>
              Selected time:
            </Text>
            <Text style={[styles.previewTime, { color: textPrimary }]}>
              {formatNumber(selectedHour)}:{formatNumber(selectedMinute)}
            </Text>
          </View>

          {/* Buttons */}
          <View style={styles.buttons}>
            <HapticPressable
              hapticStyle={ImpactFeedbackStyle.Light}
              onPress={handleCancel}
              style={[styles.button, styles.cancelButton, { borderColor }]}
            >
              <Text style={[styles.cancelButtonText, { color: textSecondary }]}>
                Cancel
              </Text>
            </HapticPressable>

            <HapticPressable
              hapticStyle={ImpactFeedbackStyle.Medium}
              onPress={handleConfirm}
              style={[styles.button, styles.confirmButton, { backgroundColor: primary }]}
            >
              <Text style={[styles.confirmButtonText, { color: primaryForeground }]}>
                Confirm
              </Text>
            </HapticPressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modal: {
    width: '90%',
    maxWidth: 400,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 24,
  },
  pickersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pickerColumn: {
    alignItems: 'center',
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  picker: {
    height: 120,
    width: 80,
    borderWidth: 1,
    borderRadius: 12,
  },
  pickerContent: {
    paddingVertical: 8,
  },
  pickerItem: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
  },
  pickerItemText: {
    fontSize: 18,
    fontWeight: '600',
  },
  separator: {
    marginHorizontal: 16,
    justifyContent: 'center',
  },
  separatorText: {
    fontSize: 24,
    fontWeight: '700',
  },
  preview: {
    alignItems: 'center',
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  previewLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  previewTime: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 2,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButton: {
    borderWidth: 1,
  },
  confirmButton: {},
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
