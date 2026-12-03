import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ConfirmDialog, ErrorMessage, FormField, getErrorMessage } from '../../components';
import { theme } from '../../theme';
import { createSession, updateSession, deleteSession } from '../../services/trainerSessionsService';
import { formatDate, nowLocalDateTime, parseDate, parseTime, timeOf, todayIso } from '../../utils/date';
import { validateOptionalNumber, onlyErrors } from '../../utils/validation';

const { colors, spacing, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_NAME = 45;

function requiredInt(value, label, min, max) {
  if (!value.trim()) return `Unesite ${label.toLowerCase()}.`;
  return validateOptionalNumber(value, { label, min, max, integer: true });
}

function validate(form, enrolledCount) {
  const date = parseDate(form.date);
  const time = parseTime(form.time);
  const name = form.name.trim();

  let timeError;
  if (!form.time.trim()) timeError = 'Unesite vrijeme početka.';
  else if (!time) timeError = 'Unesite vrijeme kao hh:mm, npr. 18:00.';
  else if (date && `${date}T${time}:00` <= nowLocalDateTime()) timeError = 'Termin ne može početi u prošlosti.';

  let maxError = requiredInt(form.maxMembers, 'Kapacitet', 1, 100);
  if (!maxError && Number(form.maxMembers) < enrolledCount) {
    maxError = `Kapacitet ne može biti manji od broja prijavljenih (${enrolledCount}).`;
  }

  return onlyErrors({
    name: !name ? 'Naziv termina je obavezan.' : name.length > MAX_NAME ? `Naziv može imati najviše ${MAX_NAME} znakova.` : undefined,
    date: !form.date.trim() ? 'Unesite datum.' : !date ? 'Unesite datum kao dd.mm.gggg.' : undefined,
    time: timeError,
    durationMinutes: requiredInt(form.durationMinutes, 'Trajanje', 15, 300),
    maxMembers: maxError,
  });
}

export default function SessionFormScreen({ navigation, route }) {
  const session = route.params?.session; // undefined = novi termin
  const enrolledCount = session?.enrolledCount ?? 0;

  const [form, setForm] = useState(() =>
    session
      ? {
          name: session.name,
          date: formatDate(session.startTime),
          time: timeOf(session.startTime),
          durationMinutes: String(session.durationMinutes),
          maxMembers: String(session.maxMembers),
        }
      : { name: '', date: formatDate(route.params?.date ?? todayIso()), time: '', durationMinutes: '60', maxMembers: '10' },
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const found = validate(form, enrolledCount);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const dateIso = parseDate(form.date);
    const data = {
      name: form.name.trim(),
      startTime: `${dateIso}T${parseTime(form.time)}`,
      durationMinutes: Number(form.durationMinutes),
      maxMembers: Number(form.maxMembers),
    };

    setSaving(true);
    setSaveError(null);
    try {
      if (session) await updateSession(session.sessionId, data);
      else await createSession(data);
      // Nazad na raspored, na dan ovog termina
      navigation.navigate('TrainerScheduleDay', { date: dateIso });
    } catch (e) {
      if (e.response?.status === 409) {
        const message = getErrorMessage(e);
        const field = /kapacitet/i.test(message) ? 'maxMembers' : 'time';
        setErrors((prev) => ({ ...prev, [field]: message }));
      } else {
        setSaveError(e);
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    setSaveError(null);
    try {
      await deleteSession(session.sessionId);
      setConfirmOpen(false);
      navigation.goBack();
    } catch (e) {
      setConfirmOpen(false);
      if (e.response?.status === 404) navigation.goBack(); // već obrisan
      else setSaveError(e);
    } finally {
      setDeleting(false);
    }
  };

  const busy = saving || deleting;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {session ? 'Uređivanje termina' : 'Novi termin'}
          </Text>
          {session ? (
            <Pressable
              onPress={() => setConfirmOpen(true)}
              disabled={busy}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Obriši termin"
              accessibilityState={{ disabled: busy }}
              style={({ pressed }) => [pressed && styles.pressed, busy && styles.disabled]}
            >
              <Ionicons name="trash-outline" size={22} color={colors.error} />
            </Pressable>
          ) : null}
        </View>
        {session ? (
          <Text style={styles.info} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Prijavljeno: {enrolledCount}/{session.maxMembers}
          </Text>
        ) : null}

        <FormField label="Naziv termina" value={form.name} onChangeText={setField('name')}
          error={errors.name} editable={!busy} maxLength={MAX_NAME} />
        <View style={styles.row}>
          <FormField label="Datum" placeholder="dd.mm.gggg." value={form.date} onChangeText={setField('date')}
            error={errors.date} editable={!busy} keyboardType="numbers-and-punctuation" style={styles.flex} />
          <FormField label="Početak" placeholder="hh:mm" value={form.time} onChangeText={setField('time')}
            error={errors.time} editable={!busy} keyboardType="numbers-and-punctuation" maxLength={5}
            style={styles.flex} />
        </View>
        <View style={styles.row}>
          <FormField label="Trajanje (min)" value={form.durationMinutes} onChangeText={setField('durationMinutes')}
            error={errors.durationMinutes} editable={!busy} keyboardType="number-pad" maxLength={3} style={styles.flex} />
          <FormField label="Kapacitet" value={form.maxMembers} onChangeText={setField('maxMembers')}
            error={errors.maxMembers} editable={!busy} keyboardType="number-pad" maxLength={3} style={styles.flex} />
        </View>

        <ErrorMessage error={saveError} inline />
        <Button title={session ? 'Sačuvaj izmjene' : 'Dodaj termin'} variant="action" onPress={save}
          loading={saving} disabled={deleting} style={styles.centerButton} />
      </ScrollView>

      {session ? (
        <ConfirmDialog
          visible={confirmOpen}
          title="Brisanje termina"
          message={
            enrolledCount > 0
              ? `Obrisati termin „${session.name}“? Prijavljeni članovi (${enrolledCount}) dobiće obavještenje o otkazivanju.`
              : `Obrisati termin „${session.name}“? Ova radnja se ne može poništiti.`
          }
          confirmLabel="Obriši"
          confirmVariant="danger"
          loading={deleting}
          onConfirm={remove}
          onCancel={() => setConfirmOpen(false)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.px24, gap: spacing.px16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.px12 },
  title: { ...typography.screenTitle, color: colors.primary, flex: 1 },
  info: { ...typography.body },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: 'row', gap: spacing.px12 },
  flex: { flex: 1 },
  centerButton: { alignSelf: 'center' },
});