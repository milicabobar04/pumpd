import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ConfirmDialog, EmptyState, ErrorMessage, dayLabel } from '../../components';
import { theme } from '../../theme';
import { deleteSession, getSchedule } from '../../services/trainerSessionsService';
import { addDaysIso, endTime, nowLocalDateTime, timeOf, todayIso, weekStartIso, weekdayShort } from '../../utils/date';

const { colors, fonts, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

// Figma prikazuje vrijeme sa tačkom: 08.00
const dotTime = (hhmm) => hhmm.replace(':', '.');

// Sedmica (pon–ned) u kojoj je izabrani dan. Strelice prelaze na prethodnu ili sljedeću sedmicu.
const WeekStrip = ({ value, onChange }) => {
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
        return (
          <Pressable
            key={iso}
            onPress={() => onChange(iso)}
            style={[styles.day, selected && styles.daySelected]}
            accessibilityRole="button"
            accessibilityLabel={dayLabel(iso)}
            accessibilityState={{ selected }}
          >
            <Text style={[styles.dayNumber, selected && styles.dayTextSelected]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {Number(iso.slice(8, 10))}
            </Text>
            <Text style={[styles.dayName, selected && styles.dayTextSelected, iso === today && !selected && styles.dayToday]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {weekdayShort(iso)}
            </Text>
            <View style={[styles.dot, !selected && styles.dotHidden]} />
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

// Red rasporeda: vrijeme početka i kraja lijevo, kartica termina desno.
// Dodir na karticu otvara izmjenu, X briše termin. Termin koji je počeo se ne može mijenjati.
const SessionRow = ({ session, started, onPress, onDelete }) => {
  const start = timeOf(session.startTime);
  const end = endTime(session.startTime, session.durationMinutes);
  const full = session.enrolledCount >= session.maxMembers;
  const label = `${start} do ${end}, ${session.name}, prijavljeno ${session.enrolledCount} od ${session.maxMembers}`;

  return (
    <View style={styles.row}>
      <View style={styles.times}>
        <Text style={styles.timeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{dotTime(start)}</Text>
        <Text style={styles.timeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{dotTime(end)}</Text>
      </View>

      <Pressable
        onPress={onPress}
        disabled={started}
        style={({ pressed }) => [styles.card, started && styles.cardPast, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={started ? `${label}. Termin je počeo ili prošao.` : `${label}. Uredi termin.`}
        accessibilityState={{ disabled: started }}
      >
        <Text style={styles.cardTitle} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{session.name}</Text>
        <Text style={[styles.cardCount, full && styles.full]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {session.enrolledCount}/{session.maxMembers}
        </Text>
        {started ? null : (
          <Pressable onPress={onDelete} hitSlop={12} style={styles.close}
            accessibilityRole="button" accessibilityLabel={`Obriši termin ${session.name}`}>
            <Ionicons name="close-circle-outline" size={20} color={colors.primary} />
          </Pressable>
        )}
      </Pressable>
    </View>
  );
};

export default function ScheduleScreen({ navigation, route }) {
  const [date, setDate] = useState(route.params?.date ?? todayIso());
  const [sessions, setSessions] = useState(null); // null = još nije učitano
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null); // termin za koji je otvoren dijalog
  const [deleting, setDeleting] = useState(false);
  const requestId = useRef(0);

  // Forma poslije čuvanja vraća ovdje sa datumom termina
  useEffect(() => {
    if (route.params?.date) changeDate(route.params.date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.date]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      const data = await getSchedule(date);
      if (id === requestId.current) {
        setSessions([...data].sort((a, b) => a.startTime.localeCompare(b.startTime)));
      }
    } catch (e) {
      if (id === requestId.current) setError(e);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [date]);

  // Ponovo se izvrši i kad se promijeni dan, jer se tada mijenja load
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function changeDate(next) {
    if (next === date) return;
    setDate(next);
    setSessions(null);
    setLoading(true);
  }

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // 10.7: prijavljeni članovi dobiju obavještenje. 404 = već obrisan, 409 = u međuvremenu počeo.
  const remove = async () => {
    setDeleting(true);
    try {
      await deleteSession(toDelete.sessionId);
      setSessions((list) => list.filter((s) => s.sessionId !== toDelete.sessionId));
    } catch (e) {
      if (e.response?.status === 404) await load();
      else setError(e);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const openNew = () => navigation.navigate('TrainerSessionForm', { date });
  const now = nowLocalDateTime();

  let body;
  if (loading && !sessions) {
    body = <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje rasporeda" />;
  } else if (!sessions) {
    body = <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />;
  } else {
    body = (
      <FlatList
        data={sessions}
        keyExtractor={(item) => String(item.sessionId)}
        renderItem={({ item }) => (
          <SessionRow
            session={item}
            started={item.startTime <= now}
            onPress={() => navigation.navigate('TrainerSessionForm', { session: item })}
            onDelete={() => setToDelete(item)}
          />
        )}
        ListHeaderComponent={error ? <ErrorMessage error={error} inline /> : null}
        ListEmptyComponent={
          <EmptyState icon="calendar-outline" title="Nema termina" message="Za ovaj dan nemate zakazanih termina." />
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
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Dnevni raspored</Text>
        <WeekStrip value={date} onChange={changeDate} />
      </View>

      <View style={styles.body}>{body}</View>

      <View style={styles.bottom}>
        <Button title="Dodaj" variant="add" onPress={openNew} />
      </View>

      <ConfirmDialog
        visible={!!toDelete}
        title="Brisanje termina"
        message={
          !toDelete
            ? ''
            : toDelete.enrolledCount > 0
              ? `Obrisati termin „${toDelete.name}“? Prijavljeni članovi (${toDelete.enrolledCount}) dobiće obavještenje o otkazivanju.`
              : `Obrisati termin „${toDelete.name}“? Ova radnja se ne može poništiti.`
        }
        confirmLabel="Obriši"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { gap: spacing.px16, paddingHorizontal: spacing.px16, paddingTop: spacing.px32 },
  title: { ...typography.screenTitle, color: colors.textLight, paddingHorizontal: spacing.px16 },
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

  // Termin
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.px24 },
  times: { justifyContent: 'space-between', alignSelf: 'stretch', minWidth: 44 },
  timeText: { fontFamily: fonts.inter400, fontSize: 11, color: colors.textSecondary },
  card: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.px32,
    paddingVertical: spacing.px8,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surface,
  },
  cardPast: { opacity: 0.5 },
  cardTitle: { fontFamily: fonts.montserrat600, fontSize: 16, color: colors.textLight },
  cardCount: { ...typography.caption, color: colors.textSecondary },
  full: { color: colors.error },
  close: { position: 'absolute', top: spacing.px4, right: spacing.px6 },
  pressed: { opacity: 0.7 },
});
