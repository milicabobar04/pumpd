import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Button, ConfirmDialog, DateTimeField, EmptyState, ErrorMessage, FormField } from '../../components';
import { theme } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { getPrograms, updateProgram, cancelProgram } from '../../services/programsService';
import { DAYS, addMonthsIso, formatDate, todayIso } from '../../utils/date';
import { validateOptionalNumber, onlyErrors } from '../../utils/validation';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_NAME = 45;
const MAX_MONTHS = 6;

const requiredInt = (value, label, min, max) =>
  value.trim()
    ? validateOptionalNumber(value, { label, min, max, integer: true })
    : `Unesite ${label.toLowerCase()}.`;

const lastEndDate = (startDate) => {
  const today = todayIso();
  return addMonthsIso(startDate > today ? startDate : today, MAX_MONTHS);
};

function validate(form, startDate) {
  return onlyErrors({
    name: form.name.trim() ? undefined : 'Naziv programa je obavezan.',
    maxMembers: requiredInt(form.maxMembers, 'Kapacitet', 1, 100),
    endDate: !form.endDate
      ? 'Izaberite datum kraja.'
      : form.endDate < startDate
        ? 'Kraj ne može biti prije početka.'
        : form.endDate > lastEndDate(startDate)
          ? `Program može trajati najviše ${MAX_MONTHS} mjeseci.`
          : undefined,
  });
}

// Uređivanje postojećeg programa. Novi program se pravi u SessionFormScreen ("Ponavljaj svake sedmice").
export default function ProgramFormScreen({ navigation, route }) {
  const { programId } = route.params;
  const { user } = useAuth();

  const [form, setForm] = useState({ name: '', maxMembers: '', endDate: '' });
  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const found = (await getPrograms({ trainerId: user.id })).find((p) => p.programId === programId);
      setProgram(found ?? null);
      if (found) setForm({ name: found.name, maxMembers: String(found.maxMembers), endDate: found.endDate });
    } catch (e) {
      setLoadError(e);
    } finally {
      setLoading(false);
    }
  }, [programId, user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const run = async (request) => {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await request();
      Alert.alert(result.message);
      navigation.popToTop();
    } catch (e) {
      setSaveError(e);
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  const save = () => {
    const found = validate(form, program.startDate);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    run(() =>
      updateProgram(programId, {
        name: form.name.trim(), maxMembers: Number(form.maxMembers), endDate: form.endDate,
      }),
    );
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje programa" />
      </View>
    );
  }
  if (!program) {
    return (
      <View style={styles.screen}>
        {loadError
          ? <ErrorMessage error={loadError} onRetry={load} />
          : <EmptyState icon="calendar-outline" title="Program je završen" message="Program više nema budućih termina." />}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          Uređivanje programa
        </Text>

        <FormField label="Naziv" value={form.name} onChangeText={setField('name')} error={errors.name}
          editable={!saving} maxLength={MAX_NAME} />
        <View style={styles.row}>
          <DateTimeField label="Početak" value={program.startDate} editable={false} style={styles.flex} />
          <DateTimeField label="Kraj" value={form.endDate} onChange={setField('endDate')} error={errors.endDate}
            minimumDate={program.startDate} maximumDate={lastEndDate(program.startDate)} editable={!saving}
            style={styles.flex} />
        </View>
        <FormField label="Kapacitet" value={form.maxMembers} onChangeText={setField('maxMembers')}
          error={errors.maxMembers} editable={!saving} keyboardType="number-pad" maxLength={3} />

        <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Sedmični termini</Text>
        <View style={styles.card}>
          {program.schedule.map((s) => (
            <Text key={`${s.dayOfWeek}-${s.startTime}`} style={styles.body} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {DAYS.find((d) => d.value === s.dayOfWeek)?.name} u {s.startTime} · {s.durationMinutes} min
            </Text>
          ))}
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Početak ({formatDate(program.startDate)}) i sedmični termini se ne mogu mijenjati. Jedan termin
            možete pomjeriti ili otkazati u rasporedu.
          </Text>
        </View>

        <ErrorMessage error={saveError} inline />
        <Button title="Sačuvaj izmjene" variant="confirm" onPress={save} loading={saving} />
        <Button title="Ukini program" variant="danger" onPress={() => setConfirmOpen(true)} disabled={saving} />
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title="Ukidanje programa"
        message={`Ukinuti program „${program.name}“? Svi budući termini se brišu, a članovi dobijaju obavještenje.`}
        confirmLabel="Ukini"
        confirmVariant="danger"
        loading={saving}
        onConfirm={() => run(() => cancelProgram(programId))}
        onCancel={() => setConfirmOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px16, gap: spacing.px16 },
  title: { ...typography.screenTitle, color: colors.primary },
  sectionTitle: { ...typography.sectionTitle },
  row: { flexDirection: 'row', gap: spacing.px12 },
  flex: { flex: 1 },
  card: { gap: spacing.px12, padding: spacing.px12, borderRadius: borderRadius.px14, borderWidth: 1, borderColor: colors.surface },
  body: { ...typography.body },
  hint: { ...typography.body, fontSize: 14, color: colors.textSecondary },
});