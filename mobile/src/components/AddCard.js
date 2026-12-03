import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme, buttonSizes } from '../theme';

const { colors, fonts, spacing, borderRadius } = theme;
const MAX_FONT_SCALE = 1.3;

// Široka kartica "Dodaj grupu  +" iz Figme (veličina kao dugme addGroup).
export const AddCard = ({ title, onPress, disabled = false, style }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    style={({ pressed }) => [styles.card, pressed && styles.pressed, disabled && styles.disabled, style]}
    accessibilityRole="button"
    accessibilityLabel={title}
    accessibilityState={{ disabled }}
  >
    <View style={styles.side} />
    <Text style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>{title}</Text>
    <View style={[styles.side, styles.right]}>
      <Ionicons name="add" size={28} color={colors.primary} />
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: buttonSizes.addGroup.height,
    paddingHorizontal: spacing.px16,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surface,
  },
  // Prazna lijeva strana iste širine kao desna, da tekst bude tačno u sredini
  side: { width: 28 },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center', fontFamily: fonts.montserrat600, fontSize: 20, color: colors.textLight },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
});
