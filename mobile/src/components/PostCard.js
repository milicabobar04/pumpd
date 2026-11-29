import React, { useEffect, useState } from 'react';
import { View, Text, Image, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme, cards } from '../theme';
import { formatDateTime } from '../utils/date';
import { getPostImageUri } from '../services/postsService';

const { colors, spacing } = theme;
const MAX_FONT_SCALE = 1.3;
const ICON_SIZE = 26;
const HIT_SLOP = 12;

// Odnos širine i visine slike iz Figme (cards.post.image); slika zauzima cijelu širinu kartice.
const IMAGE_ASPECT = cards.post.image.width / cards.post.image.height;

const ActionIcon = ({ name, color, label, busy, disabled, onPress }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled || busy}
    hitSlop={HIT_SLOP}
    style={({ pressed }) => [styles.action, (pressed || disabled) && styles.dimmed]}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
  >
    {busy ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={name} size={ICON_SIZE} color={color} />}
  </Pressable>
);

const PostImage = ({ imageUrl }) => {
  const uri = getPostImageUri(imageUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);

  if (!uri) return null;
  if (failed) {
    return (
      <View style={[styles.image, styles.imageFallback]} accessibilityLabel="Slika nije dostupna">
        <Ionicons name="image-outline" size={40} color={colors.iconMuted} />
        <Text style={cards.post.timestamp} maxFontSizeMultiplier={MAX_FONT_SCALE}>Slika nije dostupna</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={styles.image}
      resizeMode="cover"
      onError={() => setFailed(true)}
      accessibilityRole="image"
      accessibilityLabel="Slika uz objavu"
    />
  );
};

// Jedna objava trenera: autor i vrijeme, tekst, pa slika (ako postoji).
//
// post: { postId, trainerName?, content, imageUrl, postTimestamp, isSaved? }  (shema Post iz ugovora)
// authorName: ime koje se prikazuje kad objava nema trainerName (npr. sopstvene objave trenera)
//
// Akcije (prikazuje se samo ona čiji je handler zadat):
//   onAuthorPress član: dodir na avatar ili ime trenera (npr. otvara profil trenera)
//   onDelete      trener: kanta u zaglavlju za brisanje sopstvene objave (dijalog potvrde je na ekranu)
//   onToggleSave  član: oznaka ispod slike (ili teksta) za čuvanje / uklanjanje iz sačuvanih, prema post.isSaved
//   busy          spinner umjesto ikone dok traje poziv za ovu objavu
//   disabled      ikona ugašena (npr. dok traje radnja nad drugom objavom)
//
// <PostCard post={objava} onToggleSave={() => toggle(objava)} onAuthorPress={() => otvoriTrenera(objava)} />
// <PostCard post={objava} authorName="Ana Anić" onDelete={() => setToDelete(objava)} />
export const PostCard = ({
  post,
  authorName,
  onAuthorPress,
  onDelete,
  onToggleSave,
  busy = false,
  disabled = false,
  style,
}) => {
  const author = post.trainerName || authorName;
  const saved = post.isSaved === true;

  const authorInfo = (
    <>
      <Ionicons name="person-circle-outline" size={40} color={colors.iconMuted} />
      <View style={styles.headerTexts}>
        {author ? (
          <Text style={cards.post.author} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {author}
          </Text>
        ) : null}
        <Text style={cards.post.timestamp} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {formatDateTime(post.postTimestamp)}
        </Text>
      </View>
    </>
  );

  return (
    <View style={[styles.container, style]}>
      <View style={styles.header}>
        {onAuthorPress ? (
          <Pressable
            onPress={onAuthorPress}
            style={({ pressed }) => [styles.author, pressed && styles.dimmed]}
            accessibilityRole="button"
            accessibilityLabel={author ? `Profil trenera ${author}` : 'Profil trenera'}
          >
            {authorInfo}
          </Pressable>
        ) : (
          <View style={styles.author}>{authorInfo}</View>
        )}

        {onDelete ? (
          <ActionIcon
            name="trash-outline"
            color={colors.error}
            label="Obriši objavu"
            busy={busy}
            disabled={disabled}
            onPress={onDelete}
          />
        ) : null}

      </View>

      <Text style={cards.post.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {post.content}
      </Text>

      <PostImage imageUrl={post.imageUrl} />

      {onToggleSave ? (
        <View style={styles.footer}>
          <ActionIcon
            name={saved ? 'bookmark' : 'bookmark-outline'}
            color={colors.primary}
            label={saved ? 'Ukloni iz sačuvanih' : 'Sačuvaj objavu'}
            busy={busy}
            disabled={disabled}
            onPress={onToggleSave}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...cards.post.container,
    gap: spacing.px12,
    paddingBottom: spacing.px16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surface,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12 },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.px12 },
  headerTexts: { flex: 1, gap: spacing.px2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  image: {
    width: '100%',
    aspectRatio: IMAGE_ASPECT,
    borderRadius: cards.post.image.borderRadius,
    backgroundColor: colors.surface,
  },
  imageFallback: { alignItems: 'center', justifyContent: 'center', gap: spacing.px6 },
  action: { minWidth: ICON_SIZE, minHeight: ICON_SIZE, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.6 },
});

export default PostCard;
