import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorMessage,
  FormField,
  getErrorMessage,
} from '../../components';
import { theme } from '../../theme';
import {
  getGroupTrainings,
  requestEnrollment,
  cancelEnrollment,
} from '../../services/groupTrainingsService';
import { getTrainers } from '../../services/trainersService';
import {
  addDaysIso,
  formatDate,
  formatDateTime,
  nowLocalDateTime,
  parseDate,
  todayIso,
} from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const QUICK_DAYS = 7;
const WEEKDAYS = ['ned', 'pon', 'uto', 'sri', 'čet', 'pet', 'sub'];

const RELOAD_STATUSES = [400, 404, 409];

const FULL_MESSAGE = 'Termin je popunjen.';
const STARTED_MESSAGE = 'Termin je već počeo.';

const pad2 = (n) => String(n).padStart(2, '0');

const dayLabel = (iso, today) => {
  if (iso === today) return 'Danas';
  if (iso === addDaysIso(today, 1)) return 'Sutra';
  const [y, m, d] = iso.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${pad2(d)}.${pad2(m)}.`;
};

const isFull = (s) => typeof s.maxMembers === 'number' && (s.enrolledCount ?? 0) >= s.maxMembers;

const hasStarted = (s, now) => typeof s.startTime === 'string' && s.startTime <= now;

const FilterChip = ({ label, selected, onPress }) => (
  <Button
    title={label}
    variant={selected ? 'chipSelectedMedium' : 'chipMedium'}
    onPress={onPress}
    style={styles.chip}
    textStyle={styles.chipText}
  />
);

const StatusBadge = ({ icon, text, color }) => (
  <View style={[styles.badge, { borderColor: color }]}>
    <Ionicons name={icon} size={16} color={color} />
    <Text style={[styles.badgeText, { color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      {text}
    </Text>
  </View>
);

const InfoRow = ({ icon, text, color }) => (
  <View style={styles.infoRow}>
    <Ionicons name={icon} size={16} color={color ?? colors.iconMuted} />
    <Text style={[styles.infoText, color ? { color } : null]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      {text}
    </Text>
  </View>
);

function SessionActions({ session, now, busy, onEnroll, onWithdraw, onLeave }) {
  const status = session.enrollmentStatus ?? 'NONE';
  const started = hasStarted(session, now);

  if (status === 'ACCEPTED') {
    return (
      <View style={styles.actions}>
        <StatusBadge icon="checkmark-circle" text="Prijavljen" color={colors.primary} />
        {started ? null : (
          <Button
            title="Odjavi se"
            variant="danger"
            onPress={onLeave}
            disabled={busy}
            style={styles.actionButton}
          />
        )}
      </View>
    );
  }

  if (status === 'PENDING') {
    return (
      <View style={styles.actions}>
        <StatusBadge icon="time-outline" text="Zahtjev poslat · na čekanju" color={colors.accentPurpleLight} />
        {started ? null : (
          <Button
            title="Povuci zahtjev"
            variant="secondary"
            onPress={onWithdraw}
            disabled={busy}
            style={styles.actionButton}
          />
        )}
      </View>
    );
  }

  const rejected = status === 'REJECTED';
  let action;
  if (started) {
    action = <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>{STARTED_MESSAGE}</Text>;
  } else if (isFull(session)) {
    action = (
      <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {FULL_MESSAGE} Prijava nije moguća dok se ne oslobodi mjesto.
      </Text>
    );
  } else {
    action = (
      <Button
        title={rejected ? 'Prijavi se ponovo' : 'Prijavi se'}
        variant="confirm"
        onPress={onEnroll}
        loading={busy}
        style={styles.enrollButton}
      />
    );
  }

  return (
    <View style={styles.actionsColumn}>
      {rejected ? (
        <StatusBadge icon="close-circle-outline" text="Zahtjev je odbijen" color={colors.error} />
      ) : null}
      {action}
    </View>
  );
}

function SessionCard({ session, now, busy, notice, onEnroll, onWithdraw, onLeave }) {
  const capacity = `${session.enrolledCount ?? 0}/${session.maxMembers ?? '–'}`;
  const full = isFull(session);

  return (
    <View style={styles.card}>
      <View
        style={styles.cardInfo}
        accessible
        accessibilityLabel={
          `${session.name}, trener ${session.trainerName}, ${formatDateTime(session.startTime)}, ` +
          `trajanje ${session.durationMinutes} minuta, popunjeno ${capacity}`
        }
      >
        <Text style={styles.cardTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {session.name}
        </Text>
        <InfoRow icon="person-outline" text={session.trainerName} />
        <InfoRow icon="calendar-outline" text={formatDateTime(session.startTime)} />
        <View style={styles.infoLine}>
          <InfoRow icon="hourglass-outline" text={`${session.durationMinutes} min`} />
          <InfoRow
            icon="people-outline"
            text={full ? `${capacity} · popunjeno` : capacity}
            color={full ? colors.error : undefined}
          />
        </View>
      </View>

      <SessionActions
        session={session}
        now={now}
        busy={busy}
        onEnroll={onEnroll}
        onWithdraw={onWithdraw}
        onLeave={onLeave}
      />

      {notice?.type === 'error' ? <ErrorMessage message={notice.text} inline /> : null}
      {notice?.type === 'success' ? (
        <Text style={styles.success} accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {notice.text}
        </Text>
      ) : null}
    </View>
  );
}

export default function GroupTrainingsScreen() {
  const [sessions, setSessions] = useState(null);
  const [trainers, setTrainers] = useState([]);
  const [trainersError, setTrainersError] = useState(null);
  const [date, setDate] = useState(null);
  const [trainerId, setTrainerId] = useState(null);
  const [customDate, setCustomDate] = useState('');
  const [customDateError, setCustomDateError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [notices, setNotices] = useState({});
  const [confirm, setConfirm] = useState(null);
  const [now, setNow] = useState(nowLocalDateTime);

  const requestSeq = useRef(0);

  const today = todayIso();
  const quickDays = useMemo(
    () => Array.from({ length: QUICK_DAYS }, (_, i) => addDaysIso(today, i)),
    [today],
  );

  const load = useCallback(async (filters) => {
    const seq = ++requestSeq.current;
    setError(null);
    try {
      const list = await getGroupTrainings(filters);
      if (seq !== requestSeq.current) return;
      setSessions(list);
      setNow(nowLocalDateTime());
    } catch (e) {
      if (seq !== requestSeq.current) return;
      setError(e);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, []);

  const loadTrainers = useCallback(async () => {
    setTrainersError(null);
    try {
      setTrainers(await getTrainers());
    } catch (e) {
      setTrainersError(e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load({ date, trainerId });
    }, [load, date, trainerId]),
  );

  useFocusEffect(
    useCallback(() => {
      loadTrainers();
    }, [loadTrainers]),
  );

  const refresh = async () => {
    setRefreshing(true);
    setNotices({});
    await Promise.all([load({ date, trainerId }), loadTrainers()]);
    setRefreshing(false);
  };

  const changeFilter = (next) => {
    const nextDate = 'date' in next ? next.date : date;
    const nextTrainer = 'trainerId' in next ? next.trainerId : trainerId;
    if (nextDate === date && nextTrainer === trainerId) return;
    setLoading(true);
    setNotices({});
    setDate(nextDate);
    setTrainerId(nextTrainer);
  };

  const clearCustomDate = () => {
    setCustomDate('');
    setCustomDateError(null);
  };

  const applyCustomDate = () => {
    const text = customDate.trim();
    if (!text) {
      setCustomDateError(null);
      return;
    }
    const iso = parseDate(text);
    if (!iso) {
      setCustomDateError('Unesite ispravan datum u obliku dd.mm.gggg.');
      return;
    }
    setCustomDateError(null);
    changeFilter({ date: iso });
  };

  const resetFilters = () => {
    clearCustomDate();
    changeFilter({ date: null, trainerId: null });
  };

  const setNotice = (sessionId, notice) => setNotices((n) => ({ ...n, [sessionId]: notice }));

  const updateSession = (sessionId, patch) =>
    setSessions((list) =>
      list ? list.map((s) => (s.sessionId === sessionId ? { ...s, ...patch } : s)) : list,
    );

  const handleActionError = async (sessionId, e) => {
    setNotice(sessionId, { type: 'error', text: getErrorMessage(e) });
    if (RELOAD_STATUSES.includes(e?.response?.status)) {
      await load({ date, trainerId });
    }
  };

  const enroll = async (session) => {
    if (isFull(session)) {
      setNotice(session.sessionId, { type: 'error', text: FULL_MESSAGE });
      return;
    }
    setBusyId(session.sessionId);
    setNotice(session.sessionId, null);
    try {
      const result = await requestEnrollment(session.sessionId);
      updateSession(session.sessionId, { enrollmentStatus: 'PENDING' });
      setNotice(session.sessionId, {
        type: 'success',
        text: result.message || 'Zahtjev za prijavu je poslat.',
      });
    } catch (e) {
      await handleActionError(session.sessionId, e);
    } finally {
      setBusyId(null);
    }
  };

  const confirmCancel = async () => {
    if (!confirm) return;
    const { session, kind } = confirm;
    const leaving = kind === 'leave';
    setBusyId(session.sessionId);
    setNotice(session.sessionId, null);
    try {
      const result = await cancelEnrollment(session.sessionId);
      updateSession(session.sessionId, {
        enrollmentStatus: 'NONE',
        enrolledCount: leaving
          ? Math.max(0, (session.enrolledCount ?? 1) - 1)
          : session.enrolledCount,
      });
      setNotice(session.sessionId, {
        type: 'success',
        text:
          result.message ||
          (leaving ? 'Odjavljeni ste sa termina.' : 'Zahtjev za prijavu je povučen.'),
      });
    } catch (e) {
      await handleActionError(session.sessionId, e);
    } finally {
      setBusyId(null);
      setConfirm(null);
    }
  };

  const selectedTrainer = trainers.find((t) => t.trainerId === trainerId);
  const filtered = date !== null || trainerId !== null;

  const filtersHeader = (
    <View style={styles.filters}>
      <Text style={styles.filterLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Datum
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChip
          label="Svi"
          selected={date === null}
          onPress={() => {
            clearCustomDate();
            changeFilter({ date: null });
          }}
        />
        {quickDays.map((iso) => (
          <FilterChip
            key={iso}
            label={dayLabel(iso, today)}
            selected={date === iso}
            onPress={() => {
              clearCustomDate();
              changeFilter({ date: iso });
            }}
          />
        ))}
      </ScrollView>

      <View style={styles.customDate}>
        <FormField
          label="Drugi datum"
          placeholder="dd.mm.gggg."
          value={customDate}
          onChangeText={(text) => {
            setCustomDate(text);
            if (customDateError) setCustomDateError(null);
          }}
          keyboardType="numbers-and-punctuation"
          returnKeyType="search"
          onSubmitEditing={applyCustomDate}
          style={styles.customDateField}
        />
        <Button title="Prikaži" variant="confirm" onPress={applyCustomDate} />
      </View>
      {customDateError ? <ErrorMessage message={customDateError} inline /> : null}

      <Text style={styles.filterLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Trener
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChip
          label="Svi treneri"
          selected={trainerId === null}
          onPress={() => changeFilter({ trainerId: null })}
        />
        {trainers.map((t) => (
          <FilterChip
            key={t.trainerId}
            label={`${t.name} ${t.surname}`}
            selected={trainerId === t.trainerId}
            onPress={() => changeFilter({ trainerId: t.trainerId })}
          />
        ))}
      </ScrollView>
      {trainersError ? (
        <ErrorMessage
          message={`Lista trenera nije učitana. ${getErrorMessage(trainersError)}`}
          inline
        />
      ) : null}

      <Text style={styles.summary} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {date ? `Termini za ${formatDate(date)}` : 'Termini od danas nadalje'}
        {selectedTrainer ? ` · ${selectedTrainer.name} ${selectedTrainer.surname}` : ''}
      </Text>

      {/* Greška pri osvježavanju kad je lista već prikazana */}
      {error && sessions && !loading ? <ErrorMessage error={error} inline /> : null}
    </View>
  );

  let emptyComponent;
  if (loading) {
    emptyComponent = (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje termina" />
      </View>
    );
  } else if (!sessions && error) {
    emptyComponent = (
      <ErrorMessage
        error={error}
        onRetry={() => {
          setLoading(true);
          load({ date, trainerId });
        }}
      />
    );
  } else {
    emptyComponent = (
      <EmptyState
        icon="calendar-outline"
        title="Nema termina"
        message={
          filtered
            ? 'Nema grupnih termina za izabrane filtere.'
            : 'Trenutno nema zakazanih grupnih termina.'
        }
        actionLabel={filtered ? 'Poništi filtere' : undefined}
        onAction={filtered ? resetFilters : undefined}
      />
    );
  }

  const confirmSession = confirm?.session;
  const isLeave = confirm?.kind === 'leave';
  const confirmWhen = confirmSession
    ? `"${confirmSession.name}" (${formatDateTime(confirmSession.startTime)})`
    : '';

  return (
    <View style={styles.screen}>
      <FlatList
        data={loading || !sessions ? [] : sessions}
        keyExtractor={(item) => String(item.sessionId)}
        renderItem={({ item }) => (
          <SessionCard
            session={item}
            now={now}
            busy={busyId === item.sessionId}
            notice={notices[item.sessionId]}
            onEnroll={() => enroll(item)}
            onWithdraw={() => setConfirm({ session: item, kind: 'withdraw' })}
            onLeave={() => setConfirm({ session: item, kind: 'leave' })}
          />
        )}
        ListHeaderComponent={filtersHeader}
        ListEmptyComponent={emptyComponent}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      />

      <ConfirmDialog
        visible={!!confirm}
        title={isLeave ? 'Odjava sa termina' : 'Povlačenje zahtjeva'}
        message={
          isLeave
            ? `Da li ste sigurni da želite da se odjavite sa termina ${confirmWhen}? Vaše mjesto će biti oslobođeno.`
            : `Da li želite da povučete zahtjev za prijavu na termin ${confirmWhen}?`
        }
        confirmLabel={isLeave ? 'Odjavi se' : 'Povuci zahtjev'}
        confirmVariant="danger"
        loading={!!confirmSession && busyId === confirmSession.sessionId}
        onConfirm={confirmCancel}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },
  loading: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.px24 },

  filters: { gap: spacing.px8, marginBottom: spacing.px4 },
  filterLabel: { ...typography.caption, color: colors.textSecondary },
  chipRow: { gap: spacing.px8, paddingVertical: spacing.px4 },
  chip: { minHeight: 32, paddingHorizontal: spacing.px12 },
  chipText: { fontSize: 15 },
  customDate: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.px8 },
  customDateField: { flex: 1 },
  summary: { ...typography.body, color: colors.textSecondary, marginTop: spacing.px4 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.px10,
    padding: spacing.px16,
    gap: spacing.px12,
  },
  cardInfo: { gap: spacing.px6 },
  cardTitle: { ...typography.sectionTitle },
  infoLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.px16, rowGap: spacing.px6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  infoText: { ...typography.body, color: colors.textLight },

  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.px8,
  },
  actionsColumn: { gap: spacing.px8 },
  actionButton: { minWidth: 130 },
  enrollButton: { alignSelf: 'stretch' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: borderRadius.px20,
    paddingVertical: spacing.px4,
    paddingHorizontal: spacing.px10,
  },
  badgeText: { ...typography.body, fontSize: 14 },
  hint: { ...typography.body, fontSize: 14, color: colors.textSecondary },
  success: { ...typography.body, fontSize: 14, color: colors.primary },
});
