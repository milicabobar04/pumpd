import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Button, EmptyState, ErrorMessage, MonthPicker, dayLabel } from '../../components';
import { theme } from '../../theme';
import { getGroupTrainings } from '../../services/groupTrainingsService';
import { getTrainingHistory } from '../../services/userService';
import { addDaysIso, endTime, nowLocalDateTime, timeOf, todayIso, weekStartIso, weekdayShort } from '../../utils/date';

const { colors, fonts, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const STATUS = {
  ACCEPTED: { label: 'Prijavljen', icon: 'checkmark-circle', color: colors.primary },
  PENDING: { label: 'Zahtjev na čekanju', icon: 'time-outline', color: colors.accentPurpleLight },
  DONE: { label: 'Završen', icon: 'checkmark-done', color: colors.textSecondary },
};

const dateOf = (session) => session.startTime.slice(0, 10);

// Da li je termin završen (početak + trajanje je prošlo)
function isFinished(session) {
  const [y, m, d] = dateOf(session).split('-').map(Number);
  const [hh, mm] = timeOf(session.startTime).split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm + (session.durationMinutes ?? 0)) <= new Date();
}

// Termini koji tek dolaze ili traju, a član je prijavljen. Zahtjev na čekanju ima smisla samo prije početka.
const isActive = (session, now) =>
  (session.enrollmentStatus === 'ACCEPTED' && !isFinished(session)) ||
  (session.enrollmentStatus === 'PENDING' && session.startTime > now);

// Sve za jedan dan: završeni treninzi iz istorije i aktivni grupni termini, po vremenu.
function itemsForDay(date, sessions, history, now) {
  const done = history
    .filter((h) => h.date === date)
    .map((h) => ({
      key: `${h.type}-${h.trainingId}`,
      name: h.name,
      status: 'DONE',
      // istorija nema vrijeme, pa se uzima iz termina; samostalni trening ga nema
      session: h.type === 'GROUP' ? sessions.find((s) => s.sessionId === h.trainingId) : undefined,
    }));
  const doneKeys = new Set(done.map((i) => i.key));
  const active = sessions
    .filter((s) => dateOf(s) === date && isActive(s, now) && !doneKeys.has(`GROUP-${s.sessionId}`))
    .map((s) => ({ key: `GROUP-${s.sessionId}`, name: s.name, status: s.enrollmentStatus, session: s }));

  const start = (item) => item.session?.startTime ?? '9999'; // bez vremena ide na kraj
  return [...done, ...active].sort((a, b) => start(a).localeCompare(start(b)));
}

const WeekStrip = ({ value, onChange, marked }) => {
  const start = weekStartIso(value);
  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(start, i));
  const today = todayIso();

  return (
    <View style={styles.week}>
      <Pressable onPress={() => onChange(addDaysIso(value, -7))} hitSlop={12}
        accessibilityRole="button" accessibilityLabel="Prethodna sedmica">
        <Ionicons name="chevron-back" size={18} color={colors.textMuted} />
      </Pressable>
      {days.map((iso) => {
        const selected = iso === value;
        const hasTraining = marked.has(iso);
        return (
          <Pressable
            key={iso}
            onPress={() => onChange(iso)}
            style={[styles.day, selected && styles.daySelected]}
            accessibilityRole="button"
            accessibilityLabel={hasTraining ? `${dayLabel(iso)}, ima trening` : dayLabel(iso)}
            accessibilityState={{ selected }}
          >
            <Text style={[styles.dayNumber, selected && styles.dayTextSelected]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {Number(iso.slice(8, 10))}
            </Text>
            <Text style={[styles.dayName, selected && styles.dayTextSelected, iso === today && !selected && styles.dayToday]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {weekdayShort(iso)}
            </Text>
            <View style={[styles.dot, !hasTraining && styles.dotHidden]} />
          </Pressable>
        );
      })}
      <Pressable onPress={() => onChange(addDaysIso(value, 7))} hitSlop={12}
        accessibilityRole="button" accessibilityLabel="Sljedeća sedmica">
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
};

const TrainingRow = ({ item }) => {
  const { session } = item;
  const status = STATUS[item.status];
  const start = session ? timeOf(session.startTime) : null;
  const end = session ? endTime(session.startTime, session.durationMinutes ?? 0) : null;

  return (
    <View style={styles.row} accessible
      accessibilityLabel={[start && `${start} do ${end}`, item.name, session?.trainerName, status.label].filter(Boolean).join(', ')}>
      <View style={styles.times}>
        <Text style={styles.timeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{start ?? '–'}</Text>
        {end ? <Text style={styles.timeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{end}</Text> : null}
      </View>
      <View style={[styles.card, { borderColor: status.color }]}>
        <Text style={styles.cardTitle} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{item.name}</Text>
        {session ? (
          <Text style={styles.trainer} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{session.trainerName}</Text>
        ) : null}
        <View style={styles.status}>
          <Ionicons name={status.icon} size={14} color={status.color} />
          <Text style={[styles.statusText, { color: status.color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>{status.label}</Text>
        </View>
      </View>
    </View>
  );
};

// Član: lični kalendar. Budući dani prikazuju prijave na grupne termine, a prošli završene treninge iz istorije.
export default function MemberScheduleScreen({ navigation }) {
  const [date, setDate] = useState(todayIso);
  const [data, setData] = useState(null); // { sessions: termini od danas, history }
  const [pastSessions, setPastSessions] = useState({}); // datum -> termini tog prošlog dana (zbog vremena i trenera)
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [sessions, history] = await Promise.all([getGroupTrainings(), getTrainingHistory()]);
      setData({ sessions, history });
    } catch (e) {
      setError(e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const today = todayIso();
  const needsPast =
    date < today && !pastSessions[date] && !!data?.history.some((h) => h.type === 'GROUP' && h.date === date);

  useEffect(() => {
    if (!needsPast) return;
    // Ako ne uspije, trening se i dalje vidi, samo bez vremena i trenera.
    getGroupTrainings({ date })
      .then((list) => setPastSessions((p) => ({ ...p, [date]: list })))
      .catch(() => {});
  }, [needsPast, date]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const now = nowLocalDateTime();
  const marked = new Set(
    data
      ? [...data.history.map((h) => h.date), ...data.sessions.filter((s) => isActive(s, now)).map(dateOf)]
      : [],
  );

  let body;
  if (!data) {
    body = error
      ? <ErrorMessage error={error} onRetry={load} />
      : <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje rasporeda" />;
  } else {
    const sessions = date < today ? pastSessions[date] ?? [] : data.sessions;
    body = (
      <FlatList
        data={itemsForDay(date, sessions, data.history, now)}
        keyExtractor={(item) => item.key}
        renderItem={({ item }) => <TrainingRow item={item} />}
        ListHeaderComponent={error ? <ErrorMessage error={error} inline /> : null}
        ListEmptyComponent={
          <EmptyState icon="calendar-outline" title="Nema treninga"
            message={date < today ? 'Tog dana niste imali trening.' : 'Za ovaj dan niste prijavljeni ni na jedan termin.'} />
        }
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} />
        }
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Moj raspored</Text>
          <Pressable onPress={() => navigation.navigate('MemberHistory')} hitSlop={8}
            accessibilityRole="button" accessibilityLabel="Istorija treninga"
            style={({ pressed }) => [styles.historyButton, pressed && styles.pressed]}>
            <Ionicons name="time-outline" size={18} color={colors.primary} />
            <Text style={styles.historyText} maxFontSizeMultiplier={MAX_FONT_SCALE}>Istorija</Text>
          </Pressable>
        </View>
        <MonthPicker value={date} onChange={setDate} />
        <WeekStrip value={date} onChange={setDate} marked={marked} />
      </View>

      <View style={styles.body}>{body}</View>

      <View style={styles.bottom}>
        <Button title="Pronađi termin" variant="add" onPress={() => navigation.navigate('MemberGroupSessions')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { gap: spacing.px16, paddingHorizontal: spacing.px16, paddingTop: spacing.px32 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12, paddingHorizontal: spacing.px16 },
  title: { ...typography.screenTitle, color: colors.textLight, flex: 1 },
  historyButton: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.px6, minHeight: 36,
    paddingHorizontal: spacing.px12, borderRadius: borderRadius.px20, backgroundColor: colors.surface,
  },
  historyText: { ...typography.body, fontSize: 14, color: colors.primary },
  pressed: { opacity: 0.6 },
  body: { flex: 1 },
  spinner: { marginTop: spacing.px32 },
  list: { flexGrow: 1, paddingHorizontal: spacing.px32, paddingVertical: spacing.px24, gap: spacing.px16 },
  bottom: { alignItems: 'center', paddingVertical: spacing.px16 },

  // Sedmica
  week: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  day: { alignItems: 'center', minWidth: 38, paddingVertical: spacing.px6, borderRadius: borderRadius.px10 },
  daySelected: { backgroundColor: colors.surface },
  dayNumber: { fontFamily: fonts.inter400, fontSize: 18, color: colors.textSecondary },
  dayName: { fontFamily: fonts.inter400, fontSize: 11, color: colors.textSecondary },
  dayTextSelected: { color: colors.primary, fontFamily: fonts.montserrat600 },
  dayToday: { color: colors.textLight, textDecorationLine: 'underline' },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: spacing.px4, backgroundColor: colors.primary },
  dotHidden: { backgroundColor: 'transparent' },

  // Trening
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.px24 },
  times: { justifyContent: 'center', gap: spacing.px8, minWidth: 44 },
  timeText: { fontFamily: fonts.inter400, fontSize: 13, color: colors.textSecondary },
  card: {
    flex: 1, gap: spacing.px4, paddingHorizontal: spacing.px16, paddingVertical: spacing.px12,
    borderWidth: 1, borderRadius: borderRadius.px10, backgroundColor: colors.surface,
  },
  cardTitle: { fontFamily: fonts.montserrat600, fontSize: 16, color: colors.textLight },
  trainer: { ...typography.caption, color: colors.textSecondary },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.px4 },
  statusText: { ...typography.caption },
});