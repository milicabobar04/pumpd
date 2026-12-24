import React, { useState } from 'react';
import { View, Text, Pressable, Modal, Platform, StyleSheet } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';
import { theme } from '../theme';
import { formatDate } from '../utils/date';

const { colors, fonts, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const pad = (n) => String(n).padStart(2, '0');

// 'gggg-mm-dd' ili 'hh:mm' -> Date za picker (samo lokalno vrijeme, bez zona)
function toDate(value, mode) {
  if (!value) return new Date();
  if (mode === 'time') {
    const [h, m] = value.split(':').map(Number);
    return new Date(2026, 0, 1, h, m);
  }
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

const fromDate = (date, mode) =>
  mode === 'time'
    ? `${pad(date.getHours())}:${pad(date.getMinutes())}`
    : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;


export const DateTimeField = ({
  label, value, onChange, mode = 'date', placeholder, error, editable = true,
  minimumDate, maximumDate, displayValue, onClear, style,
}) => {
  const [draft, setDraft] = useState(null); // samo iOS: != null znači otvoren prozor

  const limits = {
    minimumDate: minimumDate ? toDate(minimumDate, 'date') : undefined,
    maximumDate: maximumDate ? toDate(maximumDate, 'date') : undefined,
  };

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toDate(value, mode),
        mode,
        is24Hour: true,
        ...limits,
        onValueChange: (_event, date) => onChange(fromDate(date, mode)),
      });
    } else {
      setDraft(toDate(value, mode));
    }
  };

  const shown = !value ? null : displayValue ? displayValue : mode === 'time' ? value : formatDate(value);

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>{label}</Text> : null}
      <View style={[styles.field, error && styles.fieldError, !editable && styles.disabled]}>
        <Pressable onPress={open} disabled={!editable} style={styles.press} accessibilityRole="button"
          accessibilityLabel={`${label ?? 'Izaberi datum'}: ${shown ?? 'nije izabrano'}`}>
          <Text style={[styles.value, !shown && styles.placeholder]} numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {shown ?? placeholder ?? (mode === 'time' ? 'Izaberi vrijeme' : 'Izaberi datum')}
          </Text>
          {value && onClear ? null : (
            <Ionicons name={mode === 'time' ? 'time-outline' : 'calendar-outline'} size={20} color={colors.primary} />
          )}
        </Pressable>
        {value && onClear ? (
          <Pressable onPress={onClear} hitSlop={12} accessibilityRole="button"
            accessibilityLabel={`Obriši: ${label ?? 'datum'}`}>
            <Ionicons name="close-circle-outline" size={20} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error} maxFontSizeMultiplier={MAX_FONT_SCALE}>{error}</Text> : null}

      {draft ? (
        <Modal transparent animationType="fade" onRequestClose={() => setDraft(null)}>
          <View style={styles.overlay}>
            <View style={styles.dialog}>
              <DateTimePicker value={draft} mode={mode} display="spinner" themeVariant="dark" locale="bs"
                {...limits} onValueChange={(_event, date) => setDraft(date)} />
              <View style={styles.actions}>
                <Button title="Odustani" variant="secondary" onPress={() => setDraft(null)} style={styles.flex} />
                <Button title="Potvrdi" variant="confirm" style={styles.flex}
                  onPress={() => { onChange(fromDate(draft, mode)); setDraft(null); }} />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { gap: spacing.px8 },
  label: { ...typography.label, lineHeight: 25.2, color: colors.primary, includeFontPadding: false },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: 42, paddingHorizontal: spacing.px12,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: borderRadius.px8,
  },
  fieldError: { borderColor: colors.error },
  press: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.px4 },
  value: { flex: 1, fontFamily: fonts.actor400, fontSize: 17, color: colors.border },
  placeholder: { color: colors.inputPlaceholder },
  error: { ...typography.error },
  disabled: { opacity: 0.6 },
  overlay: { flex: 1, justifyContent: 'center', padding: spacing.px24, backgroundColor: colors.overlay },
  dialog: { gap: spacing.px16, padding: spacing.px16, borderRadius: borderRadius.px10, backgroundColor: colors.background },
  actions: { flexDirection: 'row', gap: spacing.px12 },
  flex: { flex: 1 },
});
