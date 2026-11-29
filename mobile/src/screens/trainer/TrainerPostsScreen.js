import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmDialog, EmptyState, ErrorMessage, PostCard } from '../../components';
import { theme } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { getMyPosts, deletePost } from '../../services/postsService';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const DELETED_MESSAGE = 'Objava je obrisana.';
const GONE_MESSAGE = 'Objava je već obrisana. Lista je osvježena.';

const AddLink = ({ title, onPress }) => (
  <Pressable onPress={onPress} hitSlop={12} style={({ pressed }) => [styles.addLink, pressed && styles.pressed]}
    accessibilityRole="button" accessibilityLabel={title}>
    <Text style={styles.addLinkText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{title}</Text>
    <Ionicons name="add" size={24} color={colors.primary} />
  </Pressable>
);

export default function TrainerPostsScreen({ navigation }) {
  const { user } = useAuth();
  const authorName = [user?.name, user?.surname].filter(Boolean).join(' ');

  const [posts, setPosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPosts(await getMyPosts());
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
    await load();
    setRefreshing(false);
  };

  const openForm = () => {
    setNotice(null);
    navigation.navigate('TrainerPostForm');
  };

  const confirmDelete = async () => {
    const post = toDelete;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const result = await deletePost(post.postId);
      setPosts((list) => (list ?? []).filter((p) => p.postId !== post.postId));
      setNotice(result?.message || DELETED_MESSAGE);
    } catch (e) {
      if (e.response?.status === 404) {
        setNotice(GONE_MESSAGE);
        await load();
      } else {
        setError(e);
      }
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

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
            authorName={authorName}
            onDelete={() => setToDelete(item)}
            busy={deleting && toDelete?.postId === item.postId}
            disabled={deleting}
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
                Moje objave{posts.length ? ` (${posts.length})` : ''}
              </Text>
              <AddLink title="Nova objava" onPress={openForm} />
            </View>
            {notice ? (
              <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
                <Text style={styles.noticeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>{notice}</Text>
              </View>
            ) : null}
            {error ? <ErrorMessage error={error} inline /> : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="newspaper-outline"
            title="Nemate objava"
            message="Podijelite savjet ili novost sa članovima koji vas prate."
            actionLabel="Nova objava"
            onAction={openForm}
          />
        }
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
            colors={[colors.primary]} progressBackgroundColor={colors.surface} />
        }
      />

      <ConfirmDialog
        visible={!!toDelete}
        title="Brisanje objave"
        message="Objava će biti trajno obrisana, i iz sačuvanih objava članova. Da li ste sigurni?"
        confirmLabel="Obriši"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px16 },
  header: { gap: spacing.px12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.px12 },
  title: { ...typography.sectionTitle, flexShrink: 1 },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.px8 },
  addLinkText: { ...typography.label, color: colors.primary },
  pressed: { opacity: 0.7 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.px6 },
  noticeText: { ...typography.body, color: colors.primary, flex: 1 },
});
