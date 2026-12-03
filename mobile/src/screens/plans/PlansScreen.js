import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { AddCard, EmptyState, ErrorMessage, ListItem, ScreenHero, SearchBar } from '../../components';
import { theme } from '../../theme';
import { getPlans } from '../../services/trainingPlansService';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

// Ekran "Moj trening" iz Figme: slika, naslov, pretraga i lista planova.
export default function PlansScreen({ navigation }) {
  const [plans, setPlans] = useState(null); // null = još nije učitano
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setError(null);
    try {
      setPlans(await getPlans());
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

  const openForm = () => navigation.navigate('PlanForm');

  // Pretraga po nazivu i opisu, na telefonu (lista planova je kratka)
  const query = search.trim().toLowerCase();
  const visible = (plans ?? []).filter(
    (p) => !query || p.name.toLowerCase().includes(query) || (p.description ?? '').toLowerCase().includes(query),
  );

  const header = (
    <View>
      <ScreenHero />
      <View style={styles.headerContent}>
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>Moj trening</Text>
        <SearchBar value={search} onChangeText={setSearch} />
        <AddCard title="Kreiraj novi plan" onPress={openForm} />
        {error && plans ? <ErrorMessage error={error} inline /> : null}
        {plans && plans.length > 0 ? (
          <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Planovi</Text>
        ) : null}
      </View>
    </View>
  );

  let empty;
  if (loading && !plans) {
    empty = <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje planova" />;
  } else if (!plans) {
    empty = <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />;
  } else if (query) {
    empty = <EmptyState icon="search-outline" title="Nema rezultata" message={`Nijedan plan ne sadrži „${search.trim()}“.`} />;
  } else {
    empty = <EmptyState icon="clipboard-outline" title="Nemate planova" message="Napravite prvi plan treninga." />;
  }

  return (
    <FlatList
      style={styles.screen}
      data={visible}
      keyExtractor={(item) => String(item.planId)}
      renderItem={({ item }) => (
        <ListItem
          variant="exercise"
          icon="barbell-outline"
          title={item.name}
          subtitle={`${item.durationMinutes} min`}
          right={<Ionicons name="chevron-forward-circle-outline" size={22} color={colors.textLight} />}
          style={styles.item}
          accessibilityLabel={`${item.name}, ${item.durationMinutes} minuta${item.description ? `, ${item.description}` : ''}`}
          onPress={() => navigation.navigate('PlanDetails', { planId: item.planId })}
        />
      )}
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
  headerContent: { gap: spacing.px16, paddingHorizontal: spacing.px26, paddingTop: spacing.px16, paddingBottom: spacing.px4 },
  title: { ...typography.screenTitle, textAlign: 'center' },
  sectionTitle: { ...typography.sectionTitle, marginTop: spacing.px4 },
  item: { marginHorizontal: spacing.px26 },
  spinner: { marginTop: spacing.px32 },
});
