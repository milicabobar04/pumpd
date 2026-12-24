import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, ConfirmDialog, EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import { getPrograms } from '../../services/programsService';
import { requestEnrollment, cancelEnrollment } from '../../services/groupTrainingsService';
import { DAYS, formatDate, timeOf, weekdayName } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const slotLabel = (s) =>
  `${DAYS.find((d) => d.value === s.dayOfWeek)?.short} ${s.startTime} · ${s.durationMinutes} min`;

const STATUS = {
  PENDING: { label: 'Na čekanju', color: colors.accentPurpleLight },
  ACCEPTED: { label: 'Prijavljen', color: colors.primary },
  REJECTED: { label: 'Zahtjev je odbijen', color: colors.error },
};

const ProgramCard = ({ program, busy, disabled, onEnroll, onCancel }) => {
  const { enrolledCount, maxMembers, enrollmentStatus } = program;
  const status = STATUS[enrollmentStatus];
  const full = enrolledCount >= maxMembers;
  const next = program.nextSessionTime;

  let action;
  if (enrollmentStatus === 'PENDING') {
    action = <Button title="Povuci zahtjev" variant="secondary" onPress={onCancel} disabled={disabled} />;
  } else if (enrollmentStatus === 'ACCEPTED') {
    action = <Button title="Odjavi se sa programa" variant="secondary" onPress={onCancel} disabled={disabled} />;
  } else {
    action = (
      <Button
        title={full ? 'Program je popunjen' : enrollmentStatus === 'REJECTED' ? 'Prijavi se ponovo' : 'Prijavi se na program'}
        variant="confirm" onPress={onEnroll} loading={busy} disabled={full || disabled} />
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.name} maxFontSizeMultiplier={MAX_FONT_SCALE}>{program.name}</Text>
      <Text style={styles.secondary} maxFontSizeMultiplier={MAX_FONT_SCALE}>Trener: {program.trainerName}</Text>

      <View style={styles.slots}>
        {program.schedule.map((s) => (
          <View key={`${s.dayOfWeek}-${s.startTime}`} style={styles.slot}>
            <Text style={styles.slotText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{slotLabel(s)}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.secondary} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Traje: {formatDate(program.startDate)} – {formatDate(program.endDate)}
      </Text>
      <Text style={styles.secondary} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Sljedeći termin: {weekdayName(next).toLowerCase()} {formatDate(next)} u {timeOf(next)}
      </Text>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, (enrolledCount / maxMembers) * 100)}%` }]} />
      </View>
      <Text style={styles.secondary} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {enrolledCount} od {maxMembers} mjesta zauzeto
      </Text>

      {status ? (
        <View style={[styles.badge, { borderColor: status.color }]}>
          <Text style={[styles.badgeText, { color: status.color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {status.label}
          </Text>
        </View>
      ) : null}
      {action}
    </View>
  );
};

export default function ProgramsScreen() {
  const [programs, setPrograms] = useState(null); 
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [toCancel, setToCancel] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPrograms(await getPrograms());
    } catch (e) {
      setError(e);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    setActionError(null);
    await load();
    setRefreshing(false);
  };

  const run = async (program, request) => {
    setBusyId(program.programId);
    setActionError(null);
    try {
      await request(program.nextSessionId);
    } catch (e) {
      setActionError(e);
    }
    await load();
    setBusyId(null);
    setToCancel(null);
  };

  const accepted = toCancel?.enrollmentStatus === 'ACCEPTED';

  let empty;
  if (!programs && error) empty = <ErrorMessage error={error} onRetry={load} />;
  else if (!programs) empty = <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje programa" />;
  else empty = <EmptyState icon="calendar-outline" title="Nema programa" message="Trenutno nema aktivnih grupnih programa." />;

  return (
    <View style={styles.screen}>
      <FlatList
        data={programs ?? []}
        keyExtractor={(item) => String(item.programId)}
        renderItem={({ item }) => (
          <ProgramCard program={item} busy={busyId === item.programId} disabled={busyId !== null}
            onEnroll={() => run(item, requestEnrollment)} onCancel={() => setToCancel(item)} />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Programi</Text>
            <ErrorMessage error={actionError || (programs ? error : null)} inline />
          </View>
        }
        ListEmptyComponent={empty}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} />
        }
      />
      <ConfirmDialog
        visible={!!toCancel}
        title={accepted ? 'Odjava sa programa' : 'Povlačenje zahtjeva'}
        message={accepted
          ? `Odjaviti se sa programa „${toCancel?.name}“? Gubite mjesto na svim budućim terminima.`
          : `Povući zahtjev za program „${toCancel?.name}“?`}
        confirmLabel={accepted ? 'Odjavi se' : 'Povuci'}
        confirmVariant="danger"
        loading={busyId !== null}
        onConfirm={() => run(toCancel, cancelEnrollment)}
        onCancel={() => setToCancel(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },
  header: { gap: spacing.px8 },
  title: { ...typography.screenTitle, color: colors.primary },
  card: { gap: spacing.px10, padding: spacing.px16, borderRadius: borderRadius.px14, backgroundColor: colors.surface },
  name: { ...typography.sectionTitle },
  secondary: { ...typography.body, fontSize: 14, color: colors.textSecondary },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.px8 },
  slot: { paddingVertical: spacing.px4, paddingHorizontal: spacing.px10, borderRadius: borderRadius.px8, backgroundColor: colors.background },
  slotText: { ...typography.body, fontSize: 14 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.background },
  fill: { height: '100%', backgroundColor: colors.primary },
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: borderRadius.px8, paddingVertical: spacing.px2, paddingHorizontal: spacing.px8 },
  badgeText: { ...typography.body, fontSize: 13 },
});
