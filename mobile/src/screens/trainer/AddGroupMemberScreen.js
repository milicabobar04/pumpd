import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, ErrorMessage, ListItem, getErrorMessage } from '../../components';
import { theme } from '../../theme';
import { addGroupMember, getFollowers } from '../../services/trainerGroupsService';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

export default function AddGroupMemberScreen({ navigation, route }) {
  const { group, memberIds = [] } = route.params;
  const [followers, setFollowers] = useState(null);
  const [error, setError] = useState(null);
  const [addingId, setAddingId] = useState(null);
  const [excluded, setExcluded] = useState(memberIds);

  const load = async () => {
    setError(null);
    try {
      setFollowers(await getFollowers());
    } catch (e) {
      setError(e);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const add = async (member) => {
    setAddingId(member.memberId);
    setError(null);
    try {
      await addGroupMember(group.groupId, member.memberId);
      navigation.goBack(); // GroupMembersScreen se osvježi kroz useFocusEffect
    } catch (e) {
      const message = getErrorMessage(e);
      if (e.response?.status === 409 && /vec u grupi|već u grupi/i.test(message)) {
        setExcluded((ids) => [...ids, member.memberId]);
      } else if (e.response?.status === 400) {
        await load();
      }
      setError(e);
    } finally {
      setAddingId(null);
    }
  };

  if (!followers && !error) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje pratilaca" />
      </View>
    );
  }
  if (!followers) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={load} />
      </View>
    );
  }

  const available = followers.filter((f) => !excluded.includes(f.memberId));

  return (
    <FlatList
      style={styles.screen}
      data={available}
      keyExtractor={(item) => String(item.memberId)}
      renderItem={({ item }) => (
        <ListItem
          variant="person"
          title={`${item.name} ${item.surname}`}
          disabled={addingId !== null}
          onPress={() => add(item)}
          accessibilityLabel={`Dodaj ${item.name} ${item.surname} u grupu`}
          right={
            addingId === item.memberId
              ? <ActivityIndicator color={colors.primary} />
              : <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
          }
        />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.info} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Dodavanje u grupu „{group.name}“. U grupu se mogu dodati samo vaši pratioci.
          </Text>
          {error ? <ErrorMessage error={error} inline /> : null}
        </View>
      }
      ListEmptyComponent={
        <EmptyState icon="person-add-outline" title="Nema pratilaca za dodavanje"
          message={followers.length === 0
            ? 'Još vas niko ne prati. Članovi vas mogu zapratiti sa vašeg profila.'
            : 'Svi vaši pratioci su već u ovoj grupi.'} />
      }
      contentContainerStyle={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  spinner: { marginTop: spacing.px32 },
  list: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },
  header: { gap: spacing.px12, paddingBottom: spacing.px8 },
  info: { ...typography.body },
});
