import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ConfirmDialog, DateTimeField, EmptyState, ErrorMessage, FormField } from '../../components';
import { theme } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { getPrograms, createProgram, updateProgram, cancelProgram } from '../../services/programsService';
import { DAYS, addMonthsIso, formatDate, todayIso } from '../../utils/date';
import { validateOptionalNumber, onlyErrors } from '../../utils/validation';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_NAME = 45;
const MAX_SLOTS = 14;
const MAX_MONTHS = 6;

const requiredInt = (value, label, min, max) =>
  value.trim()
    ? validateOptionalNumber(value, { label, min, max, integer: true })
    : `Unesite ${label.toLowerCase()}.`;

const lastEndDate = (startDate) => {
  const today = todayIso();
  return addMonthsIso(startDate > today ? startDate : today, MAX_MONTHS);
};

function validate(form, isNew) {
  const errors = {
    name: form.name.trim() ? undefined : 'Naziv programa je obavezan.',
    maxMembers: requiredInt(form.maxMembers, 'Kapacitet', 1, 100),
    endDate: !form.endDate
      ? 'Izaberite datum kraja.'
      : form.endDate < form.startDate
        ? 'Kraj ne može biti prije početka.'
        : form.endDate > lastEndDate(form.startDate)
          ? `Program može trajati najviše ${MAX_MONTHS} mjeseci.`
          : undefined,
  };
  if (isNew) {
    form.slots.forEach((s) => {
      errors[`${s.key}.day`] = s.dayOfWeek ? undefined : 'Izaberite dan.';
      errors[`${s.key}.time`] = s.startTime ? undefined : 'Izaberite vrijeme.';
      errors[`${s.key}.duration`] = requiredInt(s.durationMinutes, 'Trajanje', 15, 300);
    });
  }
  return onlyErrors(errors);
}

const DayButtons = ({ value, onChange, disabled }) => (
  <View style={styles.days}>
    {DAYS.map((d) => {
      const selected = d.value === value;
      return (
        <Pressable key={d.value} onPress={() => onChange(d.value)} disabled={disabled}
          style={[styles.day, selected && styles.daySelected]}
          accessibilityRole="button" accessibilityLabel={d.name} accessibilityState={{ selected }}>
          <Text style={[styles.dayText, selected && styles.dayTextSelected]} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {d.letter}
          </Text>
        </Pressable>
      );
    })}
  </View>
);


export default function ProgramFormScreen({ navigation, route }) {
  const programId = route.params?.programId;
  const isNew = programId === undefined;
  const { user } = useAuth();

  const nextKey = useRef(0);
  const newSlot = () => ({ key: nextKey.current++, dayOfWeek: null, startTime: '', durationMinutes: '60' });

  const [form, setForm] = useState(() => {
    const startDate = route.params?.date > todayIso() ? route.params.date : todayIso();
    return { name: '', maxMembers: '10', startDate, endDate: addMonthsIso(startDate, 1), slots: [newSlot()] };
  });
  const [program, setProgram] = useState(null); 
  const [loading, setLoading] = useState(!isNew);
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
      if (found) {
        setForm((f) => ({
          ...f, name: found.name, maxMembers: String(found.maxMembers),
          startDate: found.startDate, endDate: found.endDate,
        }));
      }
    } catch (e) {
      setLoadError(e);
    } finally {
      setLoading(false);
    }
  }, [programId, user.id]);

  useEffect(() => {
    if (!isNew) load();
  }, [isNew, load]);

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const setSlot = (slotKey, field, errorKey) => (value) => {
    setForm((f) => ({ ...f, slots: f.slots.map((s) => (s.key === slotKey ? { ...s, [field]: value } : s)) }));
    setErrors((e) => ({ ...e, [`${slotKey}.${errorKey}`]: undefined }));
  };
  const addSlot = () => {
    const slot = newSlot();
    setForm((f) => ({ ...f, slots: [...f.slots, slot] }));
  };
  const removeSlot = (key) => setForm((f) => ({ ...f, slots: f.slots.filter((s) => s.key !== key) }));

  const run = async (request) => {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await request();
      Alert.alert(result.message, result.sessionCount ? `Broj napravljenih termina: ${result.sessionCount}` : undefined);
      navigation.popToTop();
    } catch (e) {
      setSaveError(e); 
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  const save = () => {
    const found = validate(form, isNew);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const data = { name: form.name.trim(), maxMembers: Number(form.maxMembers), endDate: form.endDate };
    run(() =>
      isNew
        ? createProgram({
            ...data,
            startDate: form.startDate,
            schedule: form.slots.map((s) => ({
              dayOfWeek: s.dayOfWeek, startTime: s.startTime, durationMinutes: Number(s.durationMinutes),
            })),
          })
        : updateProgram(programId, data),
    );
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje programa" />
      </View>
    );
  }
  if (!isNew && !program) {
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
          {isNew ? 'Novi program' : 'Uređivanje programa'}
        </Text>
        {isNew ? (
          <View style={styles.row}>
            <Button title="Jednokratno" variant="secondary" style={styles.flex} disabled={saving}
              onPress={() => navigation.replace('TrainerSessionForm', { date: route.params?.date })} />
            <Button title="Svake sedmice" variant="confirm" style={styles.flex} />
          </View>
        ) : null}

        <FormField label="Naziv" value={form.name} onChangeText={setField('name')} error={errors.name}
          editable={!saving} maxLength={MAX_NAME} />
        <View style={styles.row}>
          <DateTimeField label="Početak" value={form.startDate} onChange={setField('startDate')}
            minimumDate={todayIso()} editable={isNew && !saving} style={styles.flex} />
          <DateTimeField label="Kraj" value={form.endDate} onChange={setField('endDate')} error={errors.endDate}
            minimumDate={form.startDate} maximumDate={lastEndDate(form.startDate)} editable={!saving} style={styles.flex} />
        </View>
        <FormField label="Kapacitet" value={form.maxMembers} onChangeText={setField('maxMembers')}
          error={errors.maxMembers} editable={!saving} keyboardType="number-pad" maxLength={3} />

        <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Sedmični termini</Text>
        {isNew ? (
          <>
            {form.slots.map((s, i) => (
              <View key={s.key} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Termin {i + 1}</Text>
                  {form.slots.length > 1 ? (
                    <Pressable onPress={() => removeSlot(s.key)} disabled={saving} hitSlop={12}
                      accessibilityRole="button" accessibilityLabel={`Ukloni termin ${i + 1}`}>
                      <Ionicons name="trash-outline" size={20} color={colors.error} />
                    </Pressable>
                  ) : null}
                </View>
                <DayButtons value={s.dayOfWeek} onChange={setSlot(s.key, 'dayOfWeek', 'day')} disabled={saving} />
                {errors[`${s.key}.day`] ? <Text style={styles.error}>{errors[`${s.key}.day`]}</Text> : null}
                <View style={styles.row}>
                  <DateTimeField label="Vrijeme" mode="time" value={s.startTime} placeholder="hh:mm"
                    onChange={setSlot(s.key, 'startTime', 'time')} error={errors[`${s.key}.time`]}
                    editable={!saving} style={styles.flex} />
                  <FormField label="Trajanje (min)" value={s.durationMinutes}
                    onChangeText={setSlot(s.key, 'durationMinutes', 'duration')} error={errors[`${s.key}.duration`]}
                    editable={!saving} keyboardType="number-pad" maxLength={3} style={styles.flex} />
                </View>
              </View>
            ))}
            {form.slots.length < MAX_SLOTS ? (
              <Button title={`+ Dodaj termin (najviše ${MAX_SLOTS})`} variant="secondary" onPress={addSlot} disabled={saving} />
            ) : null}
          </>
        ) : (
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
        )}

        <ErrorMessage error={saveError} inline />
        <Button title={isNew ? 'Napravi program' : 'Sačuvaj izmjene'} variant="confirm" onPress={save} loading={saving} />
        {isNew ? null : (
          <Button title="Ukini program" variant="danger" onPress={() => setConfirmOpen(true)} disabled={saving} />
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmOpen}
        title="Ukidanje programa"
        message={`Ukinuti program „${program?.name}“? Svi budući termini se brišu, a članovi dobijaju obavještenje.`}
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
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: { ...typography.body, color: colors.textSecondary },
  days: { flexDirection: 'row', gap: spacing.px6 },
  day: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.px8, backgroundColor: colors.surface },
  daySelected: { backgroundColor: colors.primary },
  dayText: { ...typography.body, fontSize: 15 },
  dayTextSelected: { color: colors.background },
  body: { ...typography.body },
  hint: { ...typography.body, fontSize: 14, color: colors.textSecondary },
  error: { ...typography.error },
});
