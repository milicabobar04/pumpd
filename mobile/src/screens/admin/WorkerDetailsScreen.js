import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Button, ConfirmDialog, EmptyState, ErrorMessage, FormField } from '../../components';
import { theme } from '../../theme';
import { getWorker, updateWorker, deleteWorker } from '../../services/workersAdminService';
import { validateName, validateEmail, onlyErrors, MAX_NAME, MAX_EMAIL } from '../../utils/validation';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;

const InfoRow = ({ label, value }) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>{label}</Text>
    <Text style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>{value}</Text>
  </View>
);

export default function WorkerDetailsScreen({ navigation, route }) {
  const { workerId } = route.params;

  const [worker, setWorker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [form, setForm] = useState(null); // != null: otvorena izmjena
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setWorker(await getWorker(workerId));
    } catch (e) {
      if (e.response?.status === 404) setNotFound(true);
      else setLoadError(e);
    } finally {
      setLoading(false);
    }
  }, [workerId]);

  useEffect(() => {
    load();
  }, [load]);

  const startEdit = () => {
    setForm({ name: worker.name, surname: worker.surname, email: worker.email });
    setFormErrors({});
    setSaveError(null);
  };

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const found = onlyErrors({
      name: validateName(form.name, 'Ime'),
      surname: validateName(form.surname, 'Prezime'),
      email: validateEmail(form.email),
    });
    setFormErrors(found);
    if (Object.keys(found).length > 0) return;

    const data = { name: form.name.trim(), surname: form.surname.trim(), email: form.email.trim() };
    setSaving(true);
    setSaveError(null);
    try {
      await updateWorker(workerId, data);
      setWorker((w) => ({ ...w, ...data }));
      setForm(null);
    } catch (e) {
      setSaveError(e); // 409: email već koristi drugi nalog
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteWorker(workerId);
      setConfirmOpen(false);
      navigation.goBack();
    } catch (e) {
      setConfirmOpen(false);
      if (e.response?.status === 404) navigation.goBack();
      else setDeleteError(e);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje radnika" />
      </View>
    );
  }

  if (notFound) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <EmptyState
          icon="person-remove-outline"
          title="Radnik više ne postoji"
          message="Ovaj radnik je uklonjen."
        />
        <Button title="Nazad na listu" variant="action" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  if (!worker) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={loadError} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  const fullName = `${worker.name} ${worker.surname}`;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {fullName}
        </Text>
        {form ? (
          <>
            <FormField label="Ime" value={form.name} onChangeText={setField('name')} error={formErrors.name}
              editable={!saving} maxLength={MAX_NAME} />
            <FormField label="Prezime" value={form.surname} onChangeText={setField('surname')} error={formErrors.surname}
              editable={!saving} maxLength={MAX_NAME} />
            <FormField label="Email" value={form.email} onChangeText={setField('email')} error={formErrors.email}
              editable={!saving} maxLength={MAX_EMAIL} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <ErrorMessage error={saveError} inline />
            <Button title="Sačuvaj" variant="confirm" onPress={save} loading={saving} />
            <Button title="Odustani" variant="secondary" onPress={() => setForm(null)} disabled={saving} />
          </>
        ) : (
          <>
            <View style={styles.card}>
              <InfoRow label="Email" value={worker.email} />
            </View>
            <ErrorMessage error={deleteError} inline />
            <Button title="Uredi podatke" variant="action" onPress={startEdit} style={styles.deleteButton} />
            <Button title="Ukloni radnika" variant="danger" onPress={() => setConfirmOpen(true)} style={styles.deleteButton} />
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title="Uklanjanje radnika"
        message={`Da li ste sigurni da želite ukloniti radnika ${fullName}? Ova radnja se ne može poništiti.`}
        confirmLabel="Ukloni"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px24, gap: spacing.px16 },
  title: { ...typography.screenTitle, color: colors.primary },
  card: { gap: spacing.px12, padding: spacing.px16, borderRadius: borderRadius.px10, backgroundColor: colors.surface },
  row: { gap: spacing.px2 },
  rowLabel: { ...typography.caption },
  rowValue: { ...typography.body },
  deleteButton: { alignSelf: 'center', marginTop: spacing.px8 },
});
