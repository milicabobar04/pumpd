import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme';
import { getOccupancy } from '../../services/attendanceService';
import { getGroupTrainings } from '../../services/groupTrainingsService';
import { nowLocalDateTime, timeOf, todayIso } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_TODAY = 3;

const Tile = ({ icon, title, value, onPress }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${title}, ${value}` : title}
    style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
    <Ionicons name={icon} size={26} color={colors.primary} />
    <Text style={styles.tileTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>{title}</Text>
    {value ? <Text style={styles.caption} maxFontSizeMultiplier={MAX_FONT_SCALE}>{value}</Text> : null}
  </Pressable>
);


export default function HomeDashboard({ navigation }) {
  const [occupancy, setOccupancy] = useState(null);
  const [today, setToday] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getOccupancy().then((data) => active && setOccupancy(data)).catch(() => {});
      getGroupTrainings({ date: todayIso() }).then((list) => active && setToday(list)).catch(() => {});
      return () => { active = false; };
    }, []),
  );


  const openTraining = (screen) => navigation.navigate('MemberTrainings', { screen, initial: false });

  const now = nowLocalDateTime();
  const upcoming = (today ?? []).filter((s) => s.startTime > now).slice(0, MAX_TODAY);
  const people = occupancy
    ? `${occupancy.currentMembers}${occupancy.capacity ? ` od ${occupancy.capacity}` : ''} u teretani`
    : null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.tiles}>
        <Tile icon="people-outline" title="Zauzetost" value={people} onPress={() => navigation.navigate('GymOccupancy')} />
        <Tile icon="qr-code-outline" title="Moj QR kod" onPress={() => navigation.navigate('MyMembership')} />
        <Tile icon="calendar-outline" title="Programi" onPress={() => openTraining('MemberPrograms')} />
        <Tile icon="barbell-outline" title="Moji planovi" onPress={() => openTraining('Plans')} />
      </View>

      <Text style={styles.sectionTitle} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Danas na programu</Text>
      {today && upcoming.length === 0 ? (
        <Text style={styles.caption} maxFontSizeMultiplier={MAX_FONT_SCALE}>Danas nema više grupnih termina.</Text>
      ) : null}
      {upcoming.map((s) => (
        <Pressable key={s.sessionId} onPress={() => openTraining('MemberGroupSessions')} accessibilityRole="button"
          style={({ pressed }) => [styles.session, pressed && styles.pressed]}>
          <Text style={styles.time} maxFontSizeMultiplier={MAX_FONT_SCALE}>{timeOf(s.startTime)}</Text>
          <View style={styles.flex}>
            <Text style={styles.body} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{s.name}</Text>
            <Text style={styles.caption} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{s.trainerName}</Text>
          </View>
          {s.enrollmentStatus === 'ACCEPTED' ? (
            <Ionicons name="checkmark-circle" size={22} color={colors.primary} accessibilityLabel="Prijavljen" />
          ) : null}
        </Pressable>
      ))}

      <Text style={styles.sectionTitle} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Objave trenera</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.px12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.px12 },
  tile: { flexBasis: '45%', flexGrow: 1, minHeight: 92, gap: spacing.px4, padding: spacing.px14, borderRadius: borderRadius.px14, backgroundColor: colors.surface },
  tileTitle: { ...typography.body },
  caption: { ...typography.caption, color: colors.textSecondary },
  sectionTitle: { ...typography.sectionTitle, marginTop: spacing.px4 },
  session: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12, padding: spacing.px12, borderRadius: borderRadius.px10, backgroundColor: colors.surface },
  time: { ...typography.body, color: colors.primary },
  body: { ...typography.body },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
});
