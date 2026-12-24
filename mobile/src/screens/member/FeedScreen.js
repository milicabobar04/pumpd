import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState, ErrorMessage, PostCard } from '../../components';
import { theme } from '../../theme';
import HomeDashboard from './HomeDashboard';
import { getFeed, savePost, unsavePost } from '../../services/postsService';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const GONE_MESSAGE = 'Objava više nije dostupna. Lista je osvježena.';

export default function FeedScreen({ navigation }) {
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
      setPosts(await getFeed());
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

  const setSaved = (postId, isSaved) =>
    setPosts((list) => (list ?? []).map((p) => (p.postId === postId ? { ...p, isSaved } : p)));

  const toggleSave = async (post) => {
    const wasSaved = post.isSaved === true;
    setBusyId(post.postId);
    setActionError(null);
    setNotice(null);
    try {
      if (wasSaved) await unsavePost(post.postId);
      else await savePost(post.postId);
      setSaved(post.postId, !wasSaved);
    } catch (e) {
      const code = e.response?.status;
      if (!wasSaved && code === 409) {
        setSaved(post.postId, true);
      } else if (wasSaved && code === 404) {
        setSaved(post.postId, false);
      } else if (code === 404) {
        setNotice(GONE_MESSAGE);
        await load();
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
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje objava" />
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
            post={item}
            onToggleSave={() => toggleSave(item)}
            onAuthorPress={item.trainerId != null ? () => openTrainer(item.trainerId) : undefined}
            busy={busyId === item.postId}
            disabled={busyId !== null}
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <HomeDashboard navigation={navigation} />
            {notice ? (
              <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.noticeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{notice}</Text>
              </View>
            ) : null}
            <ErrorMessage error={actionError || error} inline />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="newspaper-outline"
            title="Nema objava"
            message="Ovdje se prikazuju objave trenera koje pratite. Zapratite trenera u pretrazi trenera."
            actionLabel="Pretraga trenera"
            onAction={() => navigation.navigate('MemberTrainers')}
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
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  noticeText: { ...typography.body, color: colors.primary, flex: 1 },
});
