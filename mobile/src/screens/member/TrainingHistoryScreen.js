import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import { getTrainingHistory } from '../../services/userService';
import { formatDate } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const TYPES = {
  GROUP: { label: 'Grupni trening', icon: 'account-group', color: colors.primary },
  SOLO: { label: 'Samostalni trening', icon: 'dumbbell', color: colors.accentPurpleLight },
};

function HistoryItem({ item }) {
  const type = TYPES[item.type] ?? { label: item.type, icon: 'calendar-check', color: colors.iconMuted };
  const date = formatDate(item.date);

  return (
    <View style={styles.item} accessible accessibilityLabel={`${item.name}, ${date}, ${type.label}`}>
      <View style={styles.iconBox}>
        <MaterialCommunityIcons name={type.icon} size={28} color={type.color} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {item.name}
        </Text>
        <View style={styles.meta}>
          <View style={styles.dateRow}>
            <Ionicons name="calendar-outline" size={14} color={colors.iconMuted} />
            <Text style={styles.date} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {date}
            </Text>
          </View>
          <View style={[styles.badge, { borderColor: type.color }]}>
            <Text style={[styles.badgeText, { color: type.color }]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {type.label}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// Član: pregled prethodnih treninga (SU-24), od najnovijeg.
export default function TrainingHistoryScreen() {
  const [items, setItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await getTrainingHistory());
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (loading && !items) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje istorije treninga" />
      </View>
    );
  }

  if (!items) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={items}
        // trainingId je jedinstven tek zajedno sa type (id termina ili id dolaska)
        keyExtractor={(item) => `${item.type}-${item.trainingId}`}
        renderItem={({ item }) => <HistoryItem item={item} />}
        ListHeaderComponent={error ? <ErrorMessage error={error} inline /> : null}
        ListEmptyComponent={
          <EmptyState
            icon="time-outline"
            title="Nema treninga"
            message="Ovdje će se prikazati završeni grupni i samostalni treninzi."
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

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px12,
    padding: spacing.px12,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.px10,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.px10,
    backgroundColor: colors.surfaceSlate,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: spacing.px6 },
  name: { ...typography.sectionTitle, fontSize: 18 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.px8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.px4 },
  date: { ...typography.body, fontSize: 14, color: colors.textSecondary },
  badge: {
    borderWidth: 1,
    borderRadius: borderRadius.px20,
    paddingVertical: spacing.px2,
    paddingHorizontal: spacing.px8,
  },
  badgeText: { ...typography.body, fontSize: 13 },
});
