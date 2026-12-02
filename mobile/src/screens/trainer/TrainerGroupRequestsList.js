import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Button, EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import {
  getTrainerGroupRequests,
  handleGroupRequest,
  GROUP_REQUEST_STATUS,
} from '../../services/groupTrainingsService';
import { formatDate, formatDateTime } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const FALLBACK_MESSAGES = {
  ACCEPTED: 'Zahtjev je prihvaćen.',
  REJECTED: 'Zahtjev je odbijen.',
};

const GONE_STATUSES = [404, 409];
const GONE_FALLBACK = 'Zahtjev više nije moguće obraditi. Lista je osvježena.';

const isFull = (r) => typeof r.maxMembers === 'number' && (r.enrolledCount ?? 0) >= r.maxMembers;

const InfoRow = ({ icon, text, color }) => (
  <View style={styles.infoRow}>
    <Ionicons name={icon} size={16} color={color ?? colors.iconMuted} />
    <Text style={[styles.infoText, color ? { color } : null]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      {text}
    </Text>
  </View>
);

function RequestCard({ request, busyStatus, disabled, onRespond }) {
  const full = isFull(request);
  const capacity = `${request.enrolledCount ?? 0}/${request.maxMembers ?? '–'}`;

  return (
    <View style={[styles.card, full && styles.cardFull]}>
      <View
        style={styles.cardInfo}
        accessible
        accessibilityLabel={
          `${request.memberName}, ${request.sessionName}, ${formatDateTime(request.startTime)}, ` +
          `zahtjev poslan ${formatDate(request.requestDate)}, popunjeno ${capacity}` +
          (full ? ', nema slobodnih mjesta' : '')
        }
      >
        <View style={styles.cardHeader}>
          <Ionicons name="person-circle-outline" size={40} color={colors.iconMuted} />
          <View style={styles.cardTexts}>
            <Text style={styles.memberName} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {request.memberName}
            </Text>
            <Text style={styles.requestDate} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              Zahtjev poslan {formatDate(request.requestDate)}
            </Text>
          </View>
        </View>

        <Text style={styles.sessionName} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {request.sessionName}
        </Text>
        <InfoRow icon="calendar-outline" text={formatDateTime(request.startTime)} />
        <InfoRow
          icon="people-outline"
          text={full ? `${capacity} · nema slobodnih mjesta` : `${capacity} popunjeno`}
          color={full ? colors.error : undefined}
        />
        {full ? (
          <Text style={styles.fullHint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Grupa je popunjena: zahtjev se može samo odbiti dok se ne oslobodi mjesto.
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Button
          title="Prihvati"
          variant="confirm"
          onPress={() => onRespond(request, GROUP_REQUEST_STATUS.ACCEPTED)}
          loading={busyStatus === GROUP_REQUEST_STATUS.ACCEPTED}
          disabled={disabled || full}
          style={styles.actionButton}
        />
        <Button
          title="Odbij"
          variant="danger"
          onPress={() => onRespond(request, GROUP_REQUEST_STATUS.REJECTED)}
          loading={busyStatus === GROUP_REQUEST_STATUS.REJECTED}
          disabled={disabled}
          style={styles.actionButton}
        />
      </View>
    </View>
  );
}

export function TrainerGroupRequestsList({ sessionId, onCountChange, style }) {
  const [requests, setRequests] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [pending, setPending] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);

  const busyRef = useRef(false);

  const load = useCallback(async () => {
    try {
      setRequests(await getTrainerGroupRequests(sessionId));
      setLoadError(null);
    } catch (e) {
      setLoadError(e);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (requests && onCountChange) onCountChange(requests.length);
  }, [requests, onCountChange]);

  const refresh = async () => {
    setRefreshing(true);
    setNotice(null);
    setActionError(null);
    await load();
    setRefreshing(false);
  };

  const respond = async (request, status) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPending({ requestId: request.requestId, status });
    setActionError(null);
    setNotice(null);
    try {
      const result = await handleGroupRequest(request.requestId, status);
      setRequests((list) =>
        (list ?? [])
          .filter((r) => r.requestId !== request.requestId)
          .map((r) =>
            status === GROUP_REQUEST_STATUS.ACCEPTED && r.sessionId === request.sessionId
              ? { ...r, enrolledCount: (r.enrolledCount ?? 0) + 1 }
              : r,
          ),
      );
      setNotice({ type: 'success', text: result.message || FALLBACK_MESSAGES[status] });
    } catch (e) {
      const code = e?.response?.status;
      if (GONE_STATUSES.includes(code)) {
        setNotice({ type: 'warning', text: e.response?.data?.message || GONE_FALLBACK });
        await load();
      } else {
        setActionError(e);
      }
    } finally {
      busyRef.current = false;
      setPending(null);
    }
  };

  if (loading && !requests) {
    return (
      <View style={[styles.screen, styles.centered, style]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje zahtjeva" />
      </View>
    );
  }

  if (!requests) {
    return (
      <View style={[styles.screen, style]}>
        <ErrorMessage error={loadError} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  const header = (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Zahtjevi na čekanju{requests.length ? ` (${requests.length})` : ''}
      </Text>

      {notice ? (
        <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Ionicons
            name={notice.type === 'success' ? 'checkmark-circle-outline' : 'information-circle-outline'}
            size={18}
            color={notice.type === 'success' ? colors.primary : colors.error}
          />
          <Text
            style={[styles.noticeText, notice.type !== 'success' && styles.noticeWarning]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {notice.text}
          </Text>
        </View>
      ) : null}

      <ErrorMessage error={actionError || loadError} inline />
    </View>
  );

  return (
    <View style={[styles.screen, style]}>
      <FlatList
        data={requests}
        keyExtractor={(item) => String(item.requestId)}
        renderItem={({ item }) => (
          <RequestCard
            request={item}
            busyStatus={pending?.requestId === item.requestId ? pending.status : null}
            disabled={!!pending}
            onRespond={respond}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="Nema zahtjeva"
            message="Nema zahtjeva za grupne treninge na čekanju."
          />
        }
        contentContainerStyle={styles.content}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },

  header: { gap: spacing.px8 },
  title: { ...typography.sectionTitle },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  noticeText: { ...typography.body, color: colors.primary, flex: 1 },
  noticeWarning: { color: colors.error },

  card: {
    gap: spacing.px12,
    padding: spacing.px16,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  cardFull: { borderColor: colors.error },
  cardInfo: { gap: spacing.px6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12, marginBottom: spacing.px4 },
  cardTexts: { flex: 1, gap: spacing.px2 },
  memberName: { ...typography.label },
  requestDate: { ...typography.caption, color: colors.textSecondary },
  sessionName: { ...typography.sectionTitle, fontSize: 18 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  infoText: { ...typography.body, color: colors.textLight },
  fullHint: { ...typography.caption, color: colors.textSecondary },

  actions: { flexDirection: 'row', gap: spacing.px12 },
  actionButton: { flex: 1 },
});
