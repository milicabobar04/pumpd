import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, ErrorMessage, PostCard } from '../../components';
import { theme } from '../../theme';
import { getSavedPosts, unsavePost } from '../../services/postsService';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const REMOVED_MESSAGE = 'Objava je uklonjena iz sačuvanih.';

export default function SavedPostsScreen({ navigation }) {
  const [posts, setPosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPosts(await getSavedPosts());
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
    setNotice(null);
    setActionError(null);
    await load();
    setRefreshing(false);
  };

  const remove = async (post) => {
    setBusyId(post.postId);
    setActionError(null);
    setNotice(null);
    try {
      const result = await unsavePost(post.postId);
      setPosts((list) => (list ?? []).filter((p) => p.postId !== post.postId));
      setNotice(result?.message || REMOVED_MESSAGE);
    } catch (e) {
      if (e.response?.status === 404) {
        setPosts((list) => (list ?? []).filter((p) => p.postId !== post.postId));
        setNotice(REMOVED_MESSAGE);
      } else {
        setActionError(e);
      }
    } finally {
      setBusyId(null);
    }
  };

  const openTrainer = (trainerId) => navigation.navigate('MemberTrainerProfile', { trainerId });

  if (loading && !posts) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje sačuvanih objava" />
      </View>
    );
  }

  if (!posts) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={posts}
        keyExtractor={(item) => String(item.postId)}
        renderItem={({ item }) => (
          <PostCard
            post={{ ...item, isSaved: true }}
            onToggleSave={() => remove(item)}
            onAuthorPress={item.trainerId != null ? () => openTrainer(item.trainerId) : undefined}
            busy={busyId === item.postId}
            disabled={busyId !== null}
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
              Sačuvane objave{posts.length ? ` (${posts.length})` : ''}
            </Text>
            {notice ? (
              <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.noticeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{notice}</Text>
              </View>
            ) : null}
            <ErrorMessage error={actionError || error} inline />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="bookmark-outline"
            title="Nema sačuvanih objava"
            message="Sačuvajte objavu dodirom na oznaku pored nje i pronaći ćete je ovdje."
          />
        }
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px16 },
  header: { gap: spacing.px12 },
  title: { ...typography.sectionTitle },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  noticeText: { ...typography.body, color: colors.primary, flex: 1 },
});
