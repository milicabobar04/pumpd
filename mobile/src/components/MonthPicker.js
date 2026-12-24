import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DateTimeField } from './DateTimeField';
import { theme } from '../theme';
import { MONTH_NAMES, addMonthsIso } from '../utils/date';

const { colors, spacing } = theme;

const Arrow = ({ icon, label, onPress }) => (
  <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={label}
    style={({ pressed }) => pressed && styles.pressed}>
    <Ionicons name={icon} size={24} color={colors.primary} />
  </Pressable>
);

export const MonthPicker = ({ value, onChange }) => (
  <View style={styles.row}>
    <Arrow icon="chevron-back" label="Prethodni mjesec" onPress={() => onChange(addMonthsIso(value, -1))} />
    <DateTimeField value={value} onChange={onChange} style={styles.field}
      displayValue={`${MONTH_NAMES[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`} />
    <Arrow icon="chevron-forward" label="Sljedeći mjesec" onPress={() => onChange(addMonthsIso(value, 1))} />
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12 },
  field: { flex: 1 },
  pressed: { opacity: 0.6 },
});
