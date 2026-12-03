import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../theme';

const { colors } = theme;

// Fotografija sa vrha ekrana iz Figme (Moje grupe, Moj trening).
// Kad sliku izvezeš iz Figme u mobile/assets/images/hero.jpg, zamijeni null sa:
//   require('../../assets/images/hero.jpg')
// Dok slike nema, prikazuje se tamna traka sa ikonom tega iste visine.
const HERO_IMAGE = null;

export const ScreenHero = ({ height = 120 }) =>
  HERO_IMAGE ? (
    <Image source={HERO_IMAGE} style={[styles.hero, { height }]} resizeMode="cover"
      accessibilityIgnoresInvertColors accessible={false} />
  ) : (
    <View style={[styles.hero, styles.placeholder, { height }]} accessible={false}>
      <MaterialCommunityIcons name="dumbbell" size={64} color={colors.surface} />
    </View>
  );

const styles = StyleSheet.create({
  hero: { width: '100%' },
  placeholder: { backgroundColor: colors.gray950, alignItems: 'center', justifyContent: 'center' },
});
