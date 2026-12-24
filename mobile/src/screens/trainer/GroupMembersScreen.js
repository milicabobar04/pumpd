import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ConfirmDialog, EmptyState, ErrorMessage, ListItem } from '../../components';
import { theme } from '../../theme';
import { getGroupMembers, removeGroupMember } from '../../services/trainerGroupsService';
import { formatDateTime, nowLocalDateTime } from '../../utils/date';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

export default function GroupMembersScreen({ navigation, route }) {
  const { group } = route.params;
  const [members, setMembers] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [toRemove, setToRemove] = useState(null); // član za koga je otvoren dijalog
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setMembers(await getGroupMembers(group.groupId));
    } catch (e) {
      setError(e);
    }
  }, [group.groupId]);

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

  const remove = async () => {
    setRemoving(true);
    try {
      await removeGroupMember(group.groupId, toRemove.memberId);
      setMembers((list) => list.filter((m) => m.memberId !== toRemove.memberId));
    } catch (e) {
      if (e.response?.status === 404) await load();
      else setError(e);
    } finally {
      setRemoving(false);
      setToRemove(null);
    }
  };

  const started = group.startTime <= nowLocalDateTime();
  const count = members ? members.length : group.memberCount;
  const full = count >= group.maxMembers;

  const header = (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>{group.name}</Text>
      <Text style={styles.info} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {formatDateTime(group.startTime)} · članova {count}/{group.maxMembers}
      </Text>

      {started ? (
        <Text style={styles.note} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          Termin je počeo ili prošao, članovi se više ne mogu mijenjati.
        </Text>
      ) : (
        <>
          <Pressable
            onPress={() => navigation.navigate('TrainerAddGroupMember', { group, memberIds: (members ?? []).map((m) => m.memberId) })}
            disabled={full}
            hitSlop={12}
            style={({ pressed }) => [styles.addLink, full && styles.disabled, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Dodaj člana"
            accessibilityState={{ disabled: full }}
          >
            <Text style={styles.addLinkText} maxFontSizeMultiplier={MAX_FONT_SCALE}>Dodaj člana</Text>
            <Ionicons name="add" size={24} color={colors.primary} />
          </Pressable>
          {full ? (
            <Text style={styles.note} maxFontSizeMultiplier={MAX_FONT_SCALE}>Grupa je puna.</Text>
          ) : null}
          <Button
            title="Zahtjevi za prijavu"
            variant="secondary"
            onPress={() => navigation.navigate('TrainerGroupRequests', { sessionId: group.sessionId })}
            style={styles.centerButton}
          />
          {group.isProgram ? (
            <Button
              title="Uredi program"
              variant="secondary"
              onPress={() => navigation.navigate('TrainerProgramEdit', { programId: group.groupId })}
              style={styles.centerButton}
            />
          ) : null}
        </>
      )}
      {error && members ? <ErrorMessage error={error} inline /> : null}
    </View>
  );

  if (!members && !error) {
    return (
      <View style={styles.screen}>
        {header}
        <ActivityIndicator size="large" color={colors.primary} style={styles.spinner} accessibilityLabel="Učitavanje članova" />
      </View>
    );
  }
  if (!members) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={load} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={members}
        keyExtractor={(item) => String(item.memberId)}
        renderItem={({ item }) => (
          <ListItem
            variant="person"
            title={`${item.name} ${item.surname}`}
            right={
              started ? null : (
                <Pressable
                  onPress={() => setToRemove(item)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={`Ukloni ${item.name} ${item.surname} iz grupe`}
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Ionicons name="person-remove-outline" size={22} color={colors.error} />
                </Pressable>
              )
            }
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState icon="people-outline" title="Grupa nema članova"
            message={started ? 'U ovoj grupi nije bilo članova.' : 'Dodajte članove iz liste svojih pratilaca.'} />
        }
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} />
        }
      />

      <ConfirmDialog
        visible={!!toRemove}
        title="Uklanjanje iz grupe"
        message={toRemove ? `Ukloniti člana ${toRemove.name} ${toRemove.surname} iz grupe „${group.name}“? Član će dobiti obavještenje.` : ''}
        confirmLabel="Ukloni"
        confirmVariant="danger"
        loading={removing}
        onConfirm={remove}
        onCancel={() => setToRemove(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  spinner: { marginTop: spacing.px32 },
  list: { flexGrow: 1, padding: spacing.px16, gap: spacing.px12 },
  header: { gap: spacing.px12, paddingBottom: spacing.px8 },
  title: { ...typography.screenTitle, color: colors.primary },
  info: { ...typography.body },
  note: { ...typography.caption },
  addLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: spacing.px8 },
  addLinkText: { ...typography.label, color: colors.primary },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  centerButton: { alignSelf: 'center' },
});
