import React from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';

const { colors, fonts, spacing, borderRadius } = theme;
const MAX_FONT_SCALE = 1.3;

// Polje "Pretraži" iz Figme: lupa lijevo, strelica desno.
// Kad je nešto upisano, umjesto strelice je X koji briše tekst.
export const SearchBar = ({ value, onChangeText, placeholder = 'Pretraži', style }) => (
  <View style={[styles.container, style]}>
    <Ionicons name="search-outline" size={20} color={colors.textLight} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.textLight}
      style={styles.input}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      accessibilityLabel={placeholder}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
    />
    {value ? (
      <Pressable onPress={() => onChangeText('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Obriši pretragu">
        <Ionicons name="close" size={20} color={colors.textLight} />
      </Pressable>
    ) : (
      <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
    )}
  </View>
);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px12,
    minHeight: 38,
    paddingHorizontal: spacing.px12,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surfaceSlate,
  },
  input: {
    flex: 1,
    paddingVertical: spacing.px8,
    fontFamily: fonts.inter400,
    fontSize: 14,
    color: colors.textLight,
  },
});
