import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { AddCard, EmptyState, ErrorMessage, ListItem, ScreenHero, SearchBar } from '../../components';
import { theme } from '../../theme';
import { getGroups } from '../../services/trainerGroupsService';
import { formatDate, nowLocalDateTime, timeOf, weekdayName } from '../../utils/date';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

// 'Srijeda 10.12. 12:00' – Figma prikazuje dan i vrijeme; datum je dodat jer je
// svaka grupa jedan termin, pa bi sam dan u sedmici bio dvosmislen.
const groupWhen = (startTime) => `${weekdayName(startTime)} ${formatDate(startTime).slice(0, 6)} ${timeOf(startTime)}`;

export default function GroupsScreen({ navigation }) {
  const [groups, setGroups] = useState(null); // null = još nije učitano
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      setGroups(await getGroups());
    } catch (e) {
      setError(e);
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

  // Grupa nastaje zajedno sa terminom (10.5), pa "Dodaj grupu" otvara formu za novi termin u tabu Raspored.
  // initial: false ostavlja dnevni raspored ispod forme, da strelica nazad i čuvanje vode na njega.
  const addGroup = () => navigation.navigate('TrainerSchedule', { screen: 'TrainerSessionForm', initial: false });

  const query = search.trim().toLowerCase();
  const visible = (groups ?? []).filter((g) => !query || g.name.toLowerCase().includes(query));
  const now = nowLocalDateTime();

  const header = (
    <View>
      <ScreenHero />
      <View style={styles.headerContent}>
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Moje grupe</Text>
        <SearchBar value={search} onChangeText={setSearch} />
        <AddCard title="Dodaj grupu" onPress={addGroup} style={styles.addCard} />
        {error && groups ? <ErrorMessage error={error} inline /> : null}
      </View>
    </View>
  );

  let empty = null;
  if (!groups && !error) {
    empty = <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje grupa" />;
  } else if (!groups) {
    empty = <ErrorMessage error={error} onRetry={load} />;
  } else if (query) {
    empty = <EmptyState icon="search-outline" title="Nema rezultata" message={`Nijedna grupa ne sadrži „${search.trim()}“.`} />;
  } else {
    empty = <EmptyState icon="people-outline" title="Nemate grupa" message="Grupa nastaje kad dodate termin." />;
  }

  return (
    <FlatList
      style={styles.screen}
      data={visible}
      keyExtractor={(item) => String(item.groupId)}
      renderItem={({ item }) => {
        const past = item.startTime <= now;
        return (
          <ListItem
            variant="trainingGroup"
            icon="people-outline"
            title={item.name}
            subtitle={groupWhen(item.startTime)}
            right={<Ionicons name="chevron-forward-circle-outline" size={22} color={colors.textLight} />}
            style={[styles.item, past && styles.past]}
            accessibilityLabel={`${item.name}, ${groupWhen(item.startTime)}, članova ${item.memberCount} od ${item.maxMembers}${past ? ', završen' : ''}`}
            onPress={() => navigation.navigate('TrainerGroupMembers', { group: item })}
          />
        );
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={<View style={styles.item}>{empty}</View>}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
          colors={[colors.primary]} progressBackgroundColor={colors.surface} />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, gap: spacing.px8, paddingBottom: spacing.px24 },
  headerContent: { gap: spacing.px24, paddingHorizontal: spacing.px26, paddingTop: spacing.px16, paddingBottom: spacing.px4 },
  title: { ...typography.screenTitle, textAlign: 'center' },
  addCard: { marginTop: spacing.px8 },
  item: { marginHorizontal: spacing.px26 },
  spinner: { marginTop: spacing.px32 },
  past: { opacity: 0.6 },
});
