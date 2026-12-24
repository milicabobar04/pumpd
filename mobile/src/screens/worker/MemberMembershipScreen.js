import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Button, ConfirmDialog, DateTimeField, EmptyState, ErrorMessage } from '../../components';
import { theme } from '../../theme';
import { getMemberMembership, getMembershipTiers, updateMemberMembership, extendMembership } from '../../services/membershipService';
import { addMonthsIso, formatDate, todayIso } from '../../utils/date';
import { onlyErrors } from '../../utils/validation';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const EXTEND_OPTIONS = [1, 3, 6, 12];

const monthsLabel = (n) => (n === 1 ? '1 mjesec' : n < 5 ? `${n} mjeseca` : `${n} mjeseci`);

const emptyForm = () => ({
  paymentDate: todayIso(), validUntil: addMonthsIso(todayIso(), 1), tierId: null, isStudent: false,
});
const formFrom = (m) => ({
  paymentDate: m.paymentDate, validUntil: m.validUntil, tierId: m.tierId, isStudent: m.isStudent,
});

const km = (price) => `${Number(price).toFixed(2)} KM`;

function validate(form) {
  return onlyErrors({
    validUntil: form.validUntil < form.paymentDate ? 'Datum isteka ne može biti prije datuma uplate.' : undefined,
    tierId: form.tierId === null ? 'Izaberite članarinu.' : undefined,
  });
}

const InfoRow = ({ label, value, valueStyle }) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>{label}</Text>
    <Text style={[styles.rowValue, valueStyle]} maxFontSizeMultiplier={MAX_FONT_SCALE}>{value}</Text>
  </View>
);

export default function MemberMembershipScreen({ route }) {
  const { memberId, memberName } = route.params;

  const [membership, setMembership] = useState(null);
  const [missing, setMissing] = useState(false); 
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [tiers, setTiers] = useState(null);
  const [tiersError, setTiersError] = useState(null);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null); // poruka o uspjehu
  const [extendMonths, setExtendMonths] = useState(null); // != null: otvoren dijalog

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setMembership(await getMemberMembership(memberId));
      setMissing(false);
    } catch (e) {
      if (e.response?.status === 404) {
        setMembership(null);
        setMissing(true);
      } else {
        setLoadError(e);
      }
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    load();
  }, [load]);

  const loadTiers = async () => {
    setTiersError(null);
    try {
      setTiers(await getMembershipTiers());
    } catch (e) {
      setTiersError(e);
    }
  };

  const startEdit = () => {
    if (!tiers) loadTiers();
    setForm(membership ? formFrom(membership) : emptyForm());
    setErrors({});
    setActionError(null);
    setNotice(null);
    setEditing(true);
  };

  const setField = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const save = async () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    setActionError(null);
    try {
      await updateMemberMembership(memberId, {
        paymentDate: form.paymentDate,
        validUntil: form.validUntil,
        tierId: form.tierId,
        isStudent: form.isStudent,
      });
      setEditing(false);
      setNotice('Članarina je sačuvana.');
      await load();
    } catch (e) {
      setActionError(e);
    } finally {
      setSaving(false);
    }
  };

  const extend = async () => {
    setSaving(true);
    setActionError(null);
    setNotice(null);
    try {
      const result = await extendMembership(memberId, extendMonths);
      setNotice(`Članarina je produžena do ${formatDate(result.newValidUntil)}`);
      await load();
    } catch (e) {
      setActionError(e);
    } finally {
      setSaving(false);
      setExtendMonths(null);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje članarine" />
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={loadError} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  let body;
  if (editing) {
    body = (
      <>
        <View style={styles.options}>
          <Button title="Klasična" variant={form.isStudent ? 'secondary' : 'confirm'} disabled={saving}
            onPress={() => setField('isStudent')(false)} style={styles.flex} />
          <Button title="Studentska" variant={form.isStudent ? 'confirm' : 'secondary'} disabled={saving}
            onPress={() => setField('isStudent')(true)} style={styles.flex} />
        </View>
        {tiersError ? <ErrorMessage error={tiersError} onRetry={loadTiers} /> : null}
        {!tiers && !tiersError ? <ActivityIndicator color={colors.primary} accessibilityLabel="Učitavanje cjenovnika" /> : null}
        {(tiers ?? []).map((t) => {
          const selected = t.tierId === form.tierId;
          return (
            <Pressable key={t.tierId} onPress={() => setField('tierId')(t.tierId)} disabled={saving}
              style={[styles.tier, selected && styles.tierSelected]}
              accessibilityRole="radio" accessibilityState={{ selected }}>
              <Text style={[styles.tierName, selected && styles.active]} maxFontSizeMultiplier={MAX_FONT_SCALE}>{t.name}</Text>
              <Text style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {km(form.isStudent ? t.studentPrice : t.price)} / mj.
              </Text>
            </Pressable>
          );
        })}
        <ErrorMessage message={errors.tierId} inline />
        <DateTimeField label="Datum uplate" value={form.paymentDate} onChange={setField('paymentDate')} editable={!saving} />
        <DateTimeField label="Važi do" value={form.validUntil} onChange={setField('validUntil')}
          error={errors.validUntil} minimumDate={form.paymentDate} editable={!saving} />
        <ErrorMessage error={actionError} inline />
        <Button title="Sačuvaj" variant="action" onPress={save} loading={saving} style={styles.centerButton} />
        <Button title="Odustani" variant="secondary" onPress={() => setEditing(false)} disabled={saving}
          style={styles.centerButton} />
      </>
    );
  } else if (missing) {
    body = (
      <EmptyState icon="card-outline" title="Nema članarine"
        message="Ovaj član još nema evidentiranu članarinu." actionLabel="Unesi članarinu" onAction={startEdit} />
    );
  } else {
    body = (
      <>
        <View style={styles.card}>
          <InfoRow label="Status" value={membership.isActive ? 'Aktivna' : 'Istekla'}
            valueStyle={membership.isActive ? styles.active : styles.inactive} />
          <InfoRow label="Članarina" value={membership.tierName
            ? `${membership.tierName} · ${membership.isStudent ? 'studentska' : 'klasična'}`
            : 'Ručno unesena cijena'} />
          <InfoRow label="Datum uplate" value={formatDate(membership.paymentDate)} />
          <InfoRow label="Važi do" value={formatDate(membership.validUntil)} />
          <InfoRow label="Cijena" value={km(membership.price)} />
        </View>

        {notice ? <Text style={styles.notice} maxFontSizeMultiplier={MAX_FONT_SCALE}>{notice}</Text> : null}
        <ErrorMessage error={actionError} inline />

        <Text style={styles.sectionTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>Produži članarinu</Text>
        <View style={styles.options}>
          {EXTEND_OPTIONS.map((n) => (
            <Button key={n} title={monthsLabel(n)} variant="secondary" onPress={() => setExtendMonths(n)}
              disabled={saving} />
          ))}
        </View>

        <Button title="Uredi članarinu" variant="action" onPress={startEdit} style={styles.centerButton} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {memberName}
        </Text>
        {body}
      </ScrollView>

      <ConfirmDialog
        visible={extendMonths !== null}
        title="Produženje članarine"
        message={`Produžiti članarinu za ${monthsLabel(extendMonths ?? 1)}? Uplata se evidentira s današnjim datumom.`}
        confirmLabel="Produži"
        loading={saving}
        onConfirm={extend}
        onCancel={() => setExtendMonths(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px24, gap: spacing.px16 },
  title: { ...typography.screenTitle, color: colors.primary },
  sectionTitle: { ...typography.sectionTitle },
  card: { gap: spacing.px12, padding: spacing.px16, borderRadius: borderRadius.px10, backgroundColor: colors.surface },
  row: { gap: spacing.px2 },
  rowLabel: { ...typography.caption },
  rowValue: { ...typography.body },
  active: { color: colors.primary },
  inactive: { color: colors.error },
  notice: { ...typography.body, color: colors.primary },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.px8 },
  flex: { flex: 1 },
  tier: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.px16,
    borderRadius: borderRadius.px10, borderWidth: 1, borderColor: colors.surface, backgroundColor: colors.surface,
  },
  tierSelected: { borderColor: colors.primary },
  tierName: { ...typography.sectionTitle },
  centerButton: { alignSelf: 'center' },
});