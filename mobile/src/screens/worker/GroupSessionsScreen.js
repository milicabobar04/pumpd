import React, { useCallback, useRef, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { DateTimeField, DayPicker, EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import { getGroupTrainings } from '../../services/groupTrainingsService';
import { endTime, nowLocalDateTime, timeOf, todayIso } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const SessionRow = ({ session, past }) => {
  const enrolled = session.enrolledCount ?? 0;
  const full = enrolled >= session.maxMembers;
  const range = `${timeOf(session.startTime)}–${endTime(session.startTime, session.durationMinutes)}`;
  return (
    <View
      style={[styles.card, past && styles.cardPast]}
      accessible
      accessibilityLabel={`${range}, ${session.name}, trener ${session.trainerName}, ` +
        `prijavljeno ${enrolled} od ${session.maxMembers}${full ? ', popunjeno' : ''}${past ? ', završen' : ''}`}
    >
      <Text style={styles.time} maxFontSizeMultiplier={MAX_FONT_SCALE}>{range}</Text>
      <View style={styles.cardBody}>
        <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{session.name}</Text>
        <Text style={styles.caption} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>{session.trainerName}</Text>
      </View>
      <Text style={[styles.count, full && styles.full]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {full ? 'Popunjeno' : `${enrolled}/${session.maxMembers}`}
      </Text>
    </View>
  );
};

export default function GroupSessionsScreen() {
  const [date, setDate] = useState(todayIso());
  const [sessions, setSessions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      const data = await getGroupTrainings({ date });
      if (id === requestId.current) {
        setSessions([...data].sort((a, b) => a.startTime.localeCompare(b.startTime)));
      }
    } catch (e) {
      if (id === requestId.current) setError(e);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changeDate = (next) => {
    if (next === date) return; 
    setDate(next);
    setSessions(null);
    setLoading(true);
  };

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const now = nowLocalDateTime();

  let body;
  if (loading && !sessions) {
    body = <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje termina" />;
  } else if (!sessions) {
    body = <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />;
  } else {
    body = (
      <FlatList
        data={sessions}
        keyExtractor={(item) => String(item.sessionId)}
        renderItem={({ item }) => <SessionRow session={item} past={item.startTime <= now} />}
        ListHeaderComponent={
          <>
            {error ? <ErrorMessage error={error} inline /> : null}
            {sessions.length > 0 ? (
              <Text style={styles.caption} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                Ukupno termina: {sessions.length}
              </Text>
            ) : null}
          </>
        }
        ListEmptyComponent={
          <EmptyState icon="calendar-outline" title="Nema termina" message="Za ovaj dan nema zakazanih grupnih treninga." />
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
        <DayPicker value={date} onChange={changeDate} />
        <DateTimeField label="Izaberi datum" value={date} onChange={changeDate} />
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { padding: spacing.px16, paddingBottom: spacing.px4, gap: spacing.px8 },
  spinner: { marginTop: spacing.px32 },
  list: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12, padding: spacing.px16,
    borderRadius: borderRadius.px10, backgroundColor: colors.surface },
  cardPast: { opacity: 0.6 },
  time: { ...typography.body, color: colors.primary, minWidth: 96 },
  cardBody: { flex: 1, gap: spacing.px2 },
  name: { ...typography.body },
  caption: { ...typography.caption },
  count: { ...typography.label },
  full: { color: colors.error },
});