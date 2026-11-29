import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Button, ErrorMessage, FormField } from '../../components';
import { theme, cards } from '../../theme';
import { createPost, uploadPostImage, validatePostImage } from '../../services/postsService';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_CONTENT = 500;
const IMAGE_ASPECT = cards.post.image.width / cards.post.image.height;

function validateContent(text) {
  const v = text.trim();
  if (!v) return 'Unesite tekst objave.';
  if (v.length > MAX_CONTENT) return `Objava može imati najviše ${MAX_CONTENT} znakova.`;
  return undefined;
}

async function withFileSize(asset) {
  if (typeof asset.fileSize === 'number') return asset;
  try {
    const blob = await (await fetch(asset.uri)).blob();
    return { ...asset, fileSize: blob.size };
  } catch {
    return asset;
  }
}

export default function TrainerPostFormScreen({ navigation }) {
  const [content, setContent] = useState('');
  const [contentError, setContentError] = useState(undefined);
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [uploaded, setUploaded] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const length = content.trim().length;

  const changeContent = (text) => {
    setContent(text);
    if (contentError) setContentError(undefined);
  };

  const pickImage = async () => {
    setImageError(null);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = await withFileSize(result.assets[0]);
      const problem = validatePostImage(asset);
      if (problem) {
        setImageError(problem);
        return;
      }
      setImage(asset);
    } catch (e) {
      setImageError('Galerija nije dostupna. Provjerite dozvole aplikacije i pokušajte ponovo.');
    }
  };

  const removeImage = () => {
    setImage(null);
    setImageError(null);
  };

  const submit = async () => {
    const found = validateContent(content);
    setContentError(found);
    if (found) return;

    setSaving(true);
    setSaveError(null);
    try {
      let imageUrl = null;
      if (image) {
        const problem = validatePostImage(image);
        if (problem) {
          setImageError(problem);
          setSaving(false);
          return;
        }
        if (uploaded?.uri === image.uri) {
          imageUrl = uploaded.imageUrl;
        } else {
          ({ imageUrl } = await uploadPostImage(image));
          setUploaded({ uri: image.uri, imageUrl });
        }
      }
      await createPost({ content: content.trim(), imageUrl });
      navigation.goBack();
    } catch (e) {
      setSaveError(e);
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={typography.screenTitle} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          Nova objava
        </Text>

        <View style={styles.field}>
          <FormField
            label="Tekst objave"
            placeholder="Podijelite savjet, novost ili motivaciju..."
            value={content}
            onChangeText={changeContent}
            error={contentError}
            editable={!saving}
            multiline
            inputStyle={styles.textArea}
            autoCapitalize="sentences"
          />
          <Text
            style={[styles.counter, length > MAX_CONTENT && styles.counterOver]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            accessibilityLabel={`${length} od ${MAX_CONTENT} znakova`}
          >
            {length}/{MAX_CONTENT}
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>Slika (opciono)</Text>

          {image ? (
            <View>
              <Image source={{ uri: image.uri }} style={styles.preview} resizeMode="cover"
                accessibilityRole="image" accessibilityLabel="Izabrana slika" />
              <Pressable
                onPress={removeImage}
                disabled={saving}
                hitSlop={8}
                style={({ pressed }) => [styles.removeImage, (pressed || saving) && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Ukloni sliku"
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
            </View>
          ) : null}

          <Pressable
            onPress={pickImage}
            disabled={saving}
            style={({ pressed }) => [styles.pick, (pressed || saving) && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={image ? 'Promijeni sliku' : 'Izaberi sliku iz galerije'}
          >
            <Ionicons name="image-outline" size={24} color={colors.primary} />
            <Text style={styles.pickText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {image ? 'Promijeni sliku' : 'Izaberi sliku iz galerije'}
            </Text>
          </Pressable>
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            JPEG, PNG ili WebP, najviše 5 MB.
          </Text>
          <ErrorMessage error={imageError} inline />
        </View>

        <ErrorMessage error={saveError} inline />

        <View style={styles.actions}>
          <Button title="Odustani" variant="secondary" onPress={() => navigation.goBack()} disabled={saving}
            style={styles.action} />
          <Button title="Objavi" variant="confirm" onPress={submit} loading={saving} style={styles.action} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.px24, gap: spacing.px24 },
  field: { gap: spacing.px8 },
  textArea: { minHeight: 140 },
  counter: { ...typography.caption, alignSelf: 'flex-end' },
  counterOver: { color: colors.error },
  label: { ...typography.label, color: colors.primary },
  preview: {
    width: '100%',
    aspectRatio: IMAGE_ASPECT,
    borderRadius: borderRadius.px8,
    backgroundColor: colors.surface,
  },
  removeImage: {
    position: 'absolute',
    top: spacing.px8,
    right: spacing.px8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.px8,
    padding: spacing.px12,
    borderRadius: borderRadius.px8,
    backgroundColor: colors.surface,
  },
  pickText: { ...typography.body, color: colors.primary, flex: 1 },
  hint: { ...typography.caption },
  actions: { flexDirection: 'row', gap: spacing.px12, marginTop: spacing.px8 },
  action: { flex: 1 },
  pressed: { opacity: 0.6 },
});
