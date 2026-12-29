import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Switch, Animated, Alert, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, ConfirmDialog, DateTimeField, ErrorMessage, FormField, getErrorMessage } from '../../components';
import { theme } from '../../theme';
import { createSession, updateSession, deleteSession } from '../../services/trainerSessionsService';
import { createProgram } from '../../services/programsService';
import { DAYS, addMonthsIso, formatDate, nowLocalDateTime, timeOf, todayIso, weekdayName } from '../../utils/date';
import { validateOptionalNumber, onlyErrors } from '../../utils/validation';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const MAX_NAME = 45;
const MAX_SLOTS = 14; // sedmičnih termina ukupno, zajedno sa prvim
const MAX_MONTHS = 6;

// Dok trener sam ne izabere kraj, program traje mjesec dana od izabranog datuma.
const endDateOf = (form) => form.endDate || addMonthsIso(form.date, 1);

// 'gggg-mm-dd' -> 'MONDAY' ... 'SUNDAY'
const dayOfWeekOf = (iso) => DAYS.find((d) => d.name === weekdayName(iso)).value;

function requiredInt(value, label, min, max) {
  if (!value.trim()) return `Unesite ${label.toLowerCase()}.`;
  return validateOptionalNumber(value, { label, min, max, integer: true });
}

function validate(form, enrolledCount, repeat) {
  const name = form.name.trim();

  let timeError;
  if (!form.time) timeError = 'Izaberite vrijeme početka.';
  else if (`${form.date}T${form.time}:00` <= nowLocalDateTime()) timeError = 'Termin ne može početi u prošlosti.';

  let maxError = requiredInt(form.maxMembers, 'Kapacitet', 1, 100);
  if (!maxError && Number(form.maxMembers) < enrolledCount) {
    maxError = `Kapacitet ne može biti manji od broja prijavljenih (${enrolledCount}).`;
  }

  const errors = {
    name: !name ? 'Naziv termina je obavezan.' : name.length > MAX_NAME ? `Naziv može imati najviše ${MAX_NAME} znakova.` : undefined,
    time: timeError,
    durationMinutes: requiredInt(form.durationMinutes, 'Trajanje', 15, 300),
    maxMembers: maxError,
  };

  if (repeat) {
    const endDate = endDateOf(form);
    if (endDate < form.date) errors.endDate = 'Kraj ne može biti prije početka.';
    else if (endDate > addMonthsIso(form.date, MAX_MONTHS)) {
      errors.endDate = `Ponavljanje može trajati najviše ${MAX_MONTHS} mjeseci.`;
    }
    form.slots.forEach((s) => {
      errors[`${s.key}.day`] = s.dayOfWeek ? undefined : 'Izaberite dan.';
      errors[`${s.key}.time`] = s.startTime ? undefined : 'Izaberite vrijeme.';
      errors[`${s.key}.duration`] = requiredInt(s.durationMinutes, 'Trajanje', 15, 300);
    });
  }
  return onlyErrors(errors);
}

// Polja se blago pojave umjesto da "iskoče".
const FadeIn = ({ style, children }) => {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
};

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

export default function SessionFormScreen({ navigation, route }) {
  const session = route.params?.session; // undefined = novi termin
  const enrolledCount = session?.enrolledCount ?? 0;
  const isProgram = session?.isProgram === true;

  const nextKey = useRef(0);
  const [form, setForm] = useState(() => ({
    ...(session
      ? {
          name: session.name,
          date: session.startTime.slice(0, 10),
          time: timeOf(session.startTime),
          durationMinutes: String(session.durationMinutes),
          maxMembers: String(session.maxMembers),
        }
      : { name: '', date: route.params?.date ?? todayIso(), time: '', durationMinutes: '60', maxMembers: '10' }),
    endDate: '', // prazno = mjesec dana od datuma, vidi endDateOf
    slots: [], // dodatni sedmični termini; prvi je onaj iz polja Datum i Početak
  }));
  const [repeat, setRepeat] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const setSlot = (slotKey, field, errorKey) => (value) => {
    setForm((f) => ({ ...f, slots: f.slots.map((s) => (s.key === slotKey ? { ...s, [field]: value } : s)) }));
    setErrors((e) => ({ ...e, [`${slotKey}.${errorKey}`]: undefined }));
  };
  // Novi termin preuzima vrijeme i trajanje prvog, pa je najčešće dovoljno izabrati samo dan.
  const addSlot = () => {
    const key = nextKey.current++;
    setForm((f) => ({
      ...f,
      slots: [...f.slots, { key, dayOfWeek: null, startTime: f.time, durationMinutes: f.durationMinutes }],
    }));
  };
  const removeSlot = (key) => setForm((f) => ({ ...f, slots: f.slots.filter((s) => s.key !== key) }));

  const toggleRepeat = () => {
    setRepeat((r) => !r);
    setSaveError(null);
  };

  const save = async () => {
    const found = validate(form, enrolledCount, repeat);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const name = form.name.trim();
    const durationMinutes = Number(form.durationMinutes);
    const maxMembers = Number(form.maxMembers);

    setSaving(true);
    setSaveError(null);
    try {
      if (repeat) {
        const result = await createProgram({
          name,
          maxMembers,
          startDate: form.date,
          endDate: endDateOf(form),
          schedule: [
            { dayOfWeek: dayOfWeekOf(form.date), startTime: form.time, durationMinutes },
            ...form.slots.map((s) => ({
              dayOfWeek: s.dayOfWeek, startTime: s.startTime, durationMinutes: Number(s.durationMinutes),
            })),
          ],
        });
        Alert.alert(result.message, `Broj napravljenih termina: ${result.sessionCount}`);
      } else {
        const data = { name, startTime: `${form.date}T${form.time}`, durationMinutes, maxMembers };
        if (session) await updateSession(session.sessionId, data);
        else await createSession(data);
      }
      // Nazad na raspored, na dan ovog termina
      navigation.popTo('TrainerScheduleDay', { date: form.date });
    } catch (e) {
      // Kod ponavljanja poruka može da se odnosi na bilo koji termin, pa ide iznad dugmeta.
      if (e.response?.status === 409 && !repeat) {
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
      if (e.response?.status === 404) navigation.goBack();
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
        {isProgram ? (
          <Text style={styles.info} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Mijenjate samo ovaj termin. Naziv i kapacitet programa mijenjaju se u „Moje grupe“.
          </Text>
        ) : null}

        <FormField label="Naziv termina" value={form.name} onChangeText={setField('name')}
          error={errors.name} editable={!busy && !isProgram} maxLength={MAX_NAME} />
        <View style={styles.row}>
          <DateTimeField label="Datum" value={form.date} onChange={setField('date')}
            minimumDate={todayIso()} editable={!busy} style={styles.flex} />
          <DateTimeField label="Početak" mode="time" placeholder="hh:mm" value={form.time}
            onChange={setField('time')} error={errors.time} editable={!busy} style={styles.flex} />
        </View>
        <View style={styles.row}>
          <FormField label="Trajanje (min)" value={form.durationMinutes} onChangeText={setField('durationMinutes')}
            error={errors.durationMinutes} editable={!busy} keyboardType="number-pad" maxLength={3} style={styles.flex} />
          <FormField label="Kapacitet" value={form.maxMembers} onChangeText={setField('maxMembers')}
            error={errors.maxMembers} editable={!busy && !isProgram} keyboardType="number-pad" maxLength={3} style={styles.flex} />
        </View>

        {session ? null : (
          <Pressable
            onPress={toggleRepeat}
            disabled={busy}
            style={[styles.repeatRow, repeat && styles.repeatRowOn]}
            accessibilityRole="switch"
            accessibilityLabel="Ponavljaj svake sedmice"
            accessibilityState={{ checked: repeat, disabled: busy }}
          >
            <Ionicons name="repeat" size={22} color={repeat ? colors.primary : colors.textSecondary} />
            <Text style={styles.repeatText} maxFontSizeMultiplier={MAX_FONT_SCALE}>Ponavljaj svake sedmice</Text>
            {/* Dodir hvata cijeli red, prekidač samo prikazuje stanje */}
            <View pointerEvents="none">
              <Switch value={repeat} disabled={busy} thumbColor={colors.textLight}
                trackColor={{ false: colors.gray600, true: colors.primary }} ios_backgroundColor={colors.gray600} />
            </View>
          </Pressable>
        )}

        {repeat ? (
          <FadeIn style={styles.repeatFields}>
            <DateTimeField label="Ponavljaj do" value={endDateOf(form)} onChange={setField('endDate')}
              error={errors.endDate} minimumDate={form.date} maximumDate={addMonthsIso(form.date, MAX_MONTHS)}
              editable={!busy} />
            <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              Svake sedmice: {weekdayName(form.date)}{form.time ? ` u ${form.time}` : ''}, od {formatDate(form.date)} do{' '}
              {formatDate(endDateOf(form))}
            </Text>

            {form.slots.map((s, i) => (
              <FadeIn key={s.key} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Dodatni termin {i + 1}</Text>
                  <Pressable onPress={() => removeSlot(s.key)} disabled={busy} hitSlop={12}
                    accessibilityRole="button" accessibilityLabel={`Ukloni dodatni termin ${i + 1}`}>
                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                  </Pressable>
                </View>
                <DayButtons value={s.dayOfWeek} onChange={setSlot(s.key, 'dayOfWeek', 'day')} disabled={busy} />
                {errors[`${s.key}.day`] ? <Text style={styles.error}>{errors[`${s.key}.day`]}</Text> : null}
                <View style={styles.row}>
                  <DateTimeField label="Početak" mode="time" value={s.startTime} placeholder="hh:mm"
                    onChange={setSlot(s.key, 'startTime', 'time')} error={errors[`${s.key}.time`]}
                    editable={!busy} style={styles.flex} />
                  <FormField label="Trajanje (min)" value={s.durationMinutes}
                    onChangeText={setSlot(s.key, 'durationMinutes', 'duration')} error={errors[`${s.key}.duration`]}
                    editable={!busy} keyboardType="number-pad" maxLength={3} style={styles.flex} />
                </View>
              </FadeIn>
            ))}

            {form.slots.length < MAX_SLOTS - 1 ? (
              <Pressable onPress={addSlot} disabled={busy} accessibilityRole="button"
                style={({ pressed }) => [styles.addSlot, pressed && styles.pressed]}>
                <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
                <Text style={styles.addSlotText} maxFontSizeMultiplier={MAX_FONT_SCALE}>Dodaj još jedan dan u sedmici</Text>
              </Pressable>
            ) : null}
          </FadeIn>
        ) : null}

        <ErrorMessage error={saveError} inline />
        <Button title={session ? 'Sačuvaj izmjene' : repeat ? 'Dodaj termine' : 'Dodaj termin'} variant="action"
          onPress={save} loading={saving} disabled={deleting} style={styles.centerButton} />
      </ScrollView>

      {session ? (
        <ConfirmDialog
          visible={confirmOpen}
          title="Brisanje termina"
          message={
            isProgram
              ? `Otkazati ovaj termin programa „${session.name}“? Ostali termini ostaju, a članovi dobijaju obavještenje.`
              : enrolledCount > 0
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

  // Ponavljanje
  repeatRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.px12, minHeight: 52,
    paddingHorizontal: spacing.px12, borderRadius: borderRadius.px10, borderWidth: 1,
    borderColor: colors.surface, backgroundColor: colors.surface,
  },
  repeatRowOn: { borderColor: colors.primary },
  repeatText: { ...typography.body, flex: 1 },
  repeatFields: { gap: spacing.px16 },
  hint: { ...typography.body, fontSize: 14, color: colors.textSecondary },
  card: { gap: spacing.px12, padding: spacing.px12, borderRadius: borderRadius.px14, borderWidth: 1, borderColor: colors.surface },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: { ...typography.body, color: colors.textSecondary },
  days: { flexDirection: 'row', gap: spacing.px6 },
  day: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: borderRadius.px8, backgroundColor: colors.surface },
  daySelected: { backgroundColor: colors.primary },
  dayText: { ...typography.body, fontSize: 15 },
  dayTextSelected: { color: colors.background },
  addSlot: { flexDirection: 'row', alignItems: 'center', gap: spacing.px8, minHeight: 44 },
  addSlotText: { ...typography.body, color: colors.primary },
  error: { ...typography.error },
});