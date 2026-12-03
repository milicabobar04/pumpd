import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { addDaysIso, todayIso } from '../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };
const WEEKDAYS = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
const pad2 = (n) => String(n).padStart(2, '0');

// 'gggg-mm-dd' -> 'Danas, 05.12.2026.' / 'Sutra, ...' / 'Juče, ...' / 'Petak, ...'
export function dayLabel(iso) {
  const today = todayIso();
  const [y, m, d] = iso.split('-').map(Number);
  const date = `${pad2(d)}.${pad2(m)}.${y}.`;
  if (iso === today) return `Danas, ${date}`;
  if (iso === addDaysIso(today, 1)) return `Sutra, ${date}`;
  if (iso === addDaysIso(today, -1)) return `Juče, ${date}`;
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${date}`;
}

const Arrow = ({ icon, label, onPress, disabled }) => (
  <Pressable onPress={onPress} disabled={disabled} hitSlop={HIT_SLOP} accessibilityRole="button"
    accessibilityLabel={label} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
    <Ionicons name={icon} size={24} color={colors.primary} />
  </Pressable>
);

// value: 'gggg-mm-dd'; onChange(noviDatum)
export const DayPicker = ({ value, onChange, disabled = false }) => {
  const today = todayIso();
  const isToday = value === today;

  return (
    <View style={styles.row}>
      <Arrow icon="chevron-back" label="Prethodni dan" onPress={() => onChange(addDaysIso(value, -1))}
        disabled={disabled} />
      <Pressable
        onPress={() => onChange(today)}
        disabled={disabled || isToday}
        accessibilityRole="button"
        accessibilityLabel={isToday ? dayLabel(value) : `${dayLabel(value)}. Dodirni za povratak na danas.`}
        style={styles.center}
      >
        <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>{dayLabel(value)}</Text>
        {isToday ? null : (
          <Text style={styles.today} maxFontSizeMultiplier={MAX_FONT_SCALE}>Nazad na danas</Text>
        )}
      </Pressable>
      <Arrow icon="chevron-forward" label="Sljedeći dan" onPress={() => onChange(addDaysIso(value, 1))}
        disabled={disabled} />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px8,
    paddingVertical: spacing.px8,
    paddingHorizontal: spacing.px8,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surface,
  },
  arrow: { padding: spacing.px4 },
  center: { flex: 1, alignItems: 'center' },
  label: { ...typography.body, color: colors.primary },
  today: { ...typography.caption },
  pressed: { opacity: 0.6 },
});