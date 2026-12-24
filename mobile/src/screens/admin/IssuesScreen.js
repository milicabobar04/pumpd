import React, { useCallback, useRef, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Button, DateTimeField, EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import { getAdminIssues, updateIssueStatus, ISSUE_STATUSES } from '../../services/issuesService';
import { formatDate } from '../../utils/date';

const { colors, spacing, borderRadius, typography, fonts } = theme;
const MAX_FONT_SCALE = 1.3;

const STATUS_LABELS = {
  UNPROCESSED: 'Neobrađen',
  IN_PROGRESS: 'U obradi',
  PROCESSED: 'Obrađen',
};

const STATUS_COLORS = {
  UNPROCESSED: colors.error,
  IN_PROGRESS: colors.accentPurpleLight,
  PROCESSED: colors.primary,
};

const statusLabel = (status) => STATUS_LABELS[status] || status || '–';

const NO_FILTERS = { status: null, from: null, to: null };

const IssueCard = ({ issue, onChangeStatus }) => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <Ionicons name="build-outline" size={22} color={colors.iconMuted} />
      <Text style={styles.cardTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {issue.title}
      </Text>
    </View>

    <View style={styles.meta}>
      <Text style={styles.date} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        Prijavljeno: {formatDate(issue.reportDate)}
      </Text>
      <View style={[styles.badge, { borderColor: STATUS_COLORS[issue.status] || colors.border }]}>
        <Text
          style={[styles.badgeText, { color: STATUS_COLORS[issue.status] || colors.border }]}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {statusLabel(issue.status)}
        </Text>
      </View>
    </View>

    {issue.description ? (
      <Text style={styles.description} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {issue.description}
      </Text>
    ) : null}

    <Text style={styles.changeLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      Promijeni status:
    </Text>
    <View style={styles.chips}>
      {ISSUE_STATUSES.map((status) => {
        const selected = issue.status === status;
        return (
          <Button
            key={status}
            title={STATUS_LABELS[status]}
            variant={selected ? 'chipSelected' : 'chip'}
            onPress={() => (selected ? undefined : onChangeStatus(issue, status))}
            style={styles.chip}
          />
        );
      })}
    </View>
  </View>
);

export default function IssuesScreen() {
  const [issues, setIssues] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState(NO_FILTERS);
  const [updateError, setUpdateError] = useState(null);
  const requestId = useRef(0); // odgovor za stari filter se zanemaruje

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setError(null);
    try {
      const list = await getAdminIssues(filters);
      if (id === requestId.current) setIssues(list);
    } catch (e) {
      if (id === requestId.current) setError(e);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filters]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    setUpdateError(null);
    await load();
    setRefreshing(false);
  };

  const changeStatus = async (issue, status) => {
    const setStatus = (next) =>
      setIssues((list) => (list || []).map((i) => (i.issueId === issue.issueId ? { ...i, status: next } : i)));

    setUpdateError(null);
    setStatus(status); // odmah na ekranu, bez spinnera i poruke koja pomjera listu
    try {
      await updateIssueStatus(issue.issueId, { status });
    } catch (e) {
      setStatus(issue.status); // server nije prihvatio: vrati stari status
      setUpdateError(e);
    }
  };

  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = Object.values(filters).some(Boolean);

  if (loading && !issues) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje prijavljenih problema" />
      </View>
    );
  }

  if (!issues) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={issues}
        keyExtractor={(item) => String(item.issueId)}
        renderItem={({ item }) => (
          <IssueCard issue={item} onChangeStatus={changeStatus} />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.chips}>
              {[null, ...ISSUE_STATUSES].map((status) => (
                <Button key={status ?? 'ALL'} title={status ? STATUS_LABELS[status] : 'Svi'}
                  variant={filters.status === status ? 'chipSelected' : 'chip'}
                  onPress={() => setFilter({ status })} style={styles.filterChip} textStyle={styles.filterText} />
              ))}
            </View>
            <View style={styles.dates}>
              <DateTimeField label="Od" value={filters.from} maximumDate={filters.to} style={styles.dateField}
                onChange={(from) => setFilter({ from })} onClear={() => setFilter({ from: null })} />
              <DateTimeField label="Do" value={filters.to} minimumDate={filters.from} style={styles.dateField}
                onChange={(to) => setFilter({ to })} onClear={() => setFilter({ to: null })} />
            </View>
            <ErrorMessage error={updateError || error} inline />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="checkmark-done-outline"
            title="Nema prijavljenih problema"
            message={filtered ? 'Nema problema za izabrane filtere.' : 'Trenutno nema problema za obradu.'}
            actionLabel={filtered ? 'Poništi filtere' : undefined}
            onAction={filtered ? () => setFilters(NO_FILTERS) : undefined}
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
  header: { gap: spacing.px12, marginBottom: spacing.px4 },

  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: borderRadius.px10,
    padding: spacing.px16,
    gap: spacing.px10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.px8 },
  cardTitle: {
    flex: 1,
    fontFamily: fonts.actor400,
    fontSize: 18,
    color: colors.textLight,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.px8,
  },
  date: { ...typography.caption, color: colors.textSecondary },
  badge: {
    borderWidth: 1,
    borderRadius: borderRadius.px8,
    paddingHorizontal: spacing.px8,
    paddingVertical: spacing.px2,
  },
  badgeText: { fontFamily: fonts.inter500, fontSize: 13 },
  description: { ...typography.body, color: colors.textLight },
  changeLabel: { ...typography.caption, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.px8, minHeight: 24 },
  chip: { width: 'auto', maxWidth: undefined },

  filterChip: { width: 'auto', maxWidth: undefined, minHeight: 32, paddingHorizontal: spacing.px12 },
  filterText: { fontSize: 15 },
  dates: { flexDirection: 'row', gap: spacing.px12 },
  dateField: { flex: 1 },
});
