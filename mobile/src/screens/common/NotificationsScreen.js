import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../../services/notificationsService';
import { useAuth } from '../../context/AuthContext';
import {
  FollowRequestsSection,
  useFollowRequests,
  hasFollowRequestsContent,
} from '../trainer/FollowRequestsSection';
import { TrainerGroupRequestsList } from '../trainer/TrainerGroupRequestsList';

const { colors, fonts, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const DOT_SIZE = 10;

const pad = (n) => String(n).padStart(2, '0');

const parseDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatDateTime = (value) => {
  const d = parseDate(value);
  if (!d) return value ? String(value) : '';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}. u ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const sortNewestFirst = (list) =>
  [...list].sort((a, b) => {
    const ta = parseDate(a.date)?.getTime() ?? -Infinity;
    const tb = parseDate(b.date)?.getTime() ?? -Infinity;
    return tb - ta;
  });

const NotificationItem = ({ item, onPress }) => {
  const unread = item.isSeen === false;
  const when = formatDateTime(item.date);

  return (
    <Pressable
      onPress={unread ? () => onPress(item) : undefined}
      disabled={!unread}
      style={({ pressed }) => [
        styles.item,
        unread ? styles.itemUnread : styles.itemRead,
        pressed && styles.pressed,
      ]}
      accessible
      accessibilityRole={unread ? 'button' : undefined}
      accessibilityHint={unread ? 'Označava obavještenje kao pročitano' : undefined}
      accessibilityLabel={`${unread ? 'Nepročitano. ' : ''}${item.content || ''}. ${when}`}
    >
      <View style={styles.itemRow}>
        <Text
          style={[styles.message, unread ? styles.contentUnread : styles.contentRead]}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
        >
          {item.content}
        </Text>
        {unread ? <View style={styles.dot} /> : null}
      </View>

      <View style={styles.dateRow}>
        <Ionicons name="time-outline" size={14} color={colors.textMuted} />
        <Text style={styles.date} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {when}
        </Text>
      </View>
    </Pressable>
  );
};

const MarkAllReadButton = ({ onPress }) => (
  <Pressable
    onPress={onPress}
    hitSlop={12}
    style={({ pressed }) => [styles.markAll, pressed && styles.pressed]}
    accessibilityRole="button"
    accessibilityLabel="Označi sve kao pročitano"
  >
    <Ionicons name="checkmark-done-outline" size={18} color={colors.primary} />
    <Text style={styles.markAllText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
      Označi sve kao pročitano
    </Text>
  </Pressable>
);

const setSeen = (list, predicate) =>
  list.map((n) => (predicate(n) ? { ...n, isSeen: true } : n));

function NotificationsList({ style }) {
  const [notifications, setNotifications] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoadError(null);
    try {
      setNotifications(sortNewestFirst(await getNotifications()));
    } catch (e) {
      setLoadError(e);
    }
  }, []);

  useEffect(() => {
    loadNotifications().finally(() => setLoading(false));
  }, [loadNotifications]);

  const retry = async () => {
    setLoading(true);
    await loadNotifications();
    setLoading(false);
  };

  const refresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  const markOneAsRead = async (item) => {
    const id = item.notificationId;
    setNotifications((prev) => setSeen(prev, (n) => n.notificationId === id));
    try {
      await markNotificationAsRead(id);
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.notificationId === id ? { ...n, isSeen: false } : n))
      );
    }
  };

  const markAllAsRead = async () => {
    const unreadIds = new Set(
      notifications.filter((n) => n.isSeen === false).map((n) => n.notificationId)
    );
    setNotifications((prev) => setSeen(prev, () => true));
    try {
      await markAllNotificationsAsRead();
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (unreadIds.has(n.notificationId) ? { ...n, isSeen: false } : n))
      );
    }
  };

  if (loading && !notifications) {
    return (
      <View style={[styles.screen, styles.centered, style]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje obavještenja" />
      </View>
    );
  }

  if (!notifications) {
    return (
      <View style={[styles.screen, style]}>
        <ErrorMessage error={loadError} onRetry={retry} />
      </View>
    );
  }

  const hasUnread = notifications.some((n) => n.isSeen === false);

  const header =
    loadError || hasUnread ? (
      <View style={styles.header}>
        {loadError ? <ErrorMessage error={loadError} inline style={styles.inlineError} /> : null}
        {hasUnread ? <MarkAllReadButton onPress={markAllAsRead} /> : null}
      </View>
    ) : null;

  return (
    <View style={[styles.screen, style]}>
      <FlatList
        data={notifications}
        keyExtractor={(item, index) => String(item.notificationId ?? index)}
        renderItem={({ item }) => <NotificationItem item={item} onPress={markOneAsRead} />}
        contentContainerStyle={styles.content}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title="Nema obavještenja"
            message="Ovdje će se pojaviti nova obavještenja."
          />
        }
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

function FollowRequestsTab({ state, style }) {
  const [refreshing, setRefreshing] = useState(false);
  const { requests, loadError, reload, refresh } = state;

  const retry = () => reload();

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  if (!requests && !loadError) {
    return (
      <View style={[styles.screen, styles.centered, style]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje zahtjeva za praćenje" />
      </View>
    );
  }

  if (!requests) {
    return (
      <View style={[styles.screen, style]}>
        <ErrorMessage error={loadError} onRetry={retry} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, style]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        {hasFollowRequestsContent(state) ? (
          <FollowRequestsSection state={state} />
        ) : (
          <EmptyState
            icon="person-add-outline"
            title="Nema zahtjeva"
            message="Nema zahtjeva za praćenje na čekanju."
          />
        )}
      </ScrollView>
    </View>
  );
}

const TRAINER_TABS = [
  { key: 'notifications', label: 'Obavještenja' },
  { key: 'follow', label: 'Praćenje' },
  { key: 'trainings', label: 'Treninzi' },
];

const TabBar = ({ active, counts, onChange }) => (
  <View style={styles.tabBar} accessibilityRole="tablist">
    {TRAINER_TABS.map((tab) => {
      const selected = tab.key === active;
      const count = counts[tab.key];
      return (
        <Pressable
          key={tab.key}
          onPress={() => onChange(tab.key)}
          style={({ pressed }) => [styles.tab, selected && styles.tabSelected, pressed && styles.pressed]}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          accessibilityLabel={count ? `${tab.label}, ${count} na čekanju` : tab.label}
        >
          <Text
            style={[styles.tabText, selected && styles.tabTextSelected]}
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {tab.label}
          </Text>
          {count ? (
            <View style={styles.tabBadge}>
              <Text style={styles.tabBadgeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {count}
              </Text>
            </View>
          ) : null}
        </Pressable>
      );
    })}
  </View>
);

function TrainerNotifications() {
  const [active, setActive] = useState('notifications');
  const [groupCount, setGroupCount] = useState(0);
  const followRequests = useFollowRequests(true);
  const { reload: reloadFollowRequests } = followRequests;

  useEffect(() => {
    reloadFollowRequests();
  }, [reloadFollowRequests]);

  const counts = {
    follow: followRequests.requests?.length ?? 0,
    trainings: groupCount,
  };
  const hidden = (key) => (key === active ? null : styles.hidden);

  return (
    <View style={styles.screen}>
      <TabBar active={active} counts={counts} onChange={setActive} />
      <NotificationsList style={hidden('notifications')} />
      <FollowRequestsTab state={followRequests} style={hidden('follow')} />
      <TrainerGroupRequestsList onCountChange={setGroupCount} style={hidden('trainings')} />
    </View>
  );
}

export default function NotificationsScreen() {
  const { role } = useAuth();
  return role === 'TRAINER' ? <TrainerNotifications /> : <NotificationsList />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    padding: spacing.px16,
    gap: spacing.px12,
  },
  inlineError: {
    marginBottom: spacing.px4,
  },
  header: {
    gap: spacing.px8,
  },
  hidden: {
    display: 'none',
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.px16,
    marginTop: spacing.px12,
    padding: spacing.px4,
    gap: spacing.px4,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.px10,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.px6,
    minHeight: 40,
    paddingHorizontal: spacing.px6,
    borderRadius: borderRadius.px8,
  },
  tabSelected: {
    backgroundColor: colors.primary,
  },
  tabText: {
    ...typography.body,
    fontFamily: fonts.inter500,
    fontSize: 14,
    color: colors.textLight,
    flexShrink: 1,
  },
  tabTextSelected: {
    color: colors.background,
  },
  tabBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: spacing.px6,
    borderRadius: borderRadius.px10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentRed,
  },
  tabBadgeText: {
    fontFamily: fonts.inter600,
    fontSize: 12,
    color: colors.textPrimary,
  },
  markAll: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: spacing.px4,
  },
  markAllText: {
    ...typography.caption,
    fontFamily: fonts.inter500,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  item: {
    gap: spacing.px8,
    padding: spacing.px16,
    borderRadius: borderRadius.px10,
    borderLeftWidth: 3,
  },
  itemUnread: {
    backgroundColor: colors.surface,
    borderLeftColor: colors.primary,
  },
  itemRead: {
    backgroundColor: colors.background,
    borderLeftColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.px12,
  },
  message: {
    ...typography.body,
    flex: 1,
  },
  contentUnread: {
    fontFamily: fonts.inter600,
    color: colors.textPrimary,
  },
  contentRead: {
    color: colors.textSecondary,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    marginTop: spacing.px6,
    backgroundColor: colors.primary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px4,
  },
  date: {
    ...typography.caption,
  },
});
