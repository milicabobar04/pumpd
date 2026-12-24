import React, { useCallback, useState } from 'react';
import { View, Text, Image, ScrollView, RefreshControl, ActivityIndicator, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, EmptyState, ErrorMessage } from '../../components';
import { useAuth } from '../../context/AuthContext';
import { theme } from '../../theme';
import { getMyMembership } from '../../services/membershipService';
import { loadMembershipCache, saveMembershipCache, saveQrToGallery } from '../../services/membershipCache';
import { formatDate, todayIso } from '../../utils/date';

const { colors, spacing, borderRadius, typography } = theme;
const MAX_FONT_SCALE = 1.3;
const QR_SIZE = 240;

export default function MyMembershipScreen() {
  const { user } = useAuth();
  const [membership, setMembership] = useState(null);
  const [offline, setOffline] = useState(false); 
  const [savingQr, setSavingQr] = useState(false);
  const [qrNotice, setQrNotice] = useState(null);
  const [missing, setMissing] = useState(false); 
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await getMyMembership();
      setMembership(data);
      setMissing(false);
      setOffline(false);
      await saveMembershipCache(user.id, data);
    } catch (e) {
      const saved = e.response ? null : await loadMembershipCache(user.id);
      if (saved) {
        setMembership({ ...saved, isActive: saved.validUntil >= todayIso() });
        setOffline(true);
      } else if (e.response?.status === 404) setMissing(true);
      else setError(e);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const saveQr = async () => {
    setSavingQr(true);
    setQrNotice(null);
    try {
      const saved = await saveQrToGallery(membership.qrCodeUrl);
      setQrNotice(saved ? 'QR kod je sačuvan u galeriju.' : 'Dozvolite pristup galeriji u podešavanjima telefona.');
    } catch {
      setQrNotice('QR kod nije sačuvan. Pokušajte ponovo.');
    } finally {
      setSavingQr(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Učitavanje članarine" />
      </View>
    );
  }

  if (error && !membership) {
    return (
      <View style={styles.screen}>
        <ErrorMessage error={error} onRetry={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary}
          colors={[colors.primary]} progressBackgroundColor={colors.surface} />
      }
    >
      {missing ? (
        <EmptyState icon="card-outline" title="Nemate članarinu"
          message="Članarinu možete uplatiti na recepciji teretane." />
      ) : (
        <>
          <Text style={[styles.status, membership.isActive ? styles.active : styles.inactive]}
            accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {membership.isActive ? 'Aktivna članarina' : 'Članarina je istekla'}
          </Text>
          <Text style={styles.validUntil} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Važi do {formatDate(membership.validUntil)}
          </Text>

          <View style={styles.qrBox}>
            <Image source={{ uri: membership.qrCodeUrl }} style={styles.qr} resizeMode="contain"
              accessibilityLabel="QR kod za ulazak u teretanu" />
          </View>
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {membership.isActive
              ? 'Pokažite ovaj kod na recepciji pri ulasku i izlasku.'
              : 'Ulazak nije dozvoljen dok ne produžite članarinu na recepciji.'}
          </Text>

          <Button title="Sačuvaj kao sliku" variant="secondary" onPress={saveQr} loading={savingQr} />
          {qrNotice ? <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>{qrNotice}</Text> : null}
          {offline ? (
            <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>Nema interneta. Prikazani su zadnji sačuvani podaci.</Text>
          ) : null}

          <View style={styles.card}>
            {membership.tierName ? (
              <>
                <Text style={styles.rowLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>Članarina</Text>
                <Text style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {membership.tierName} · {membership.isStudent ? 'studentska' : 'klasična'}
                </Text>
              </>
            ) : null}
            <Text style={styles.rowLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>Datum uplate</Text>
            <Text style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>{formatDate(membership.paymentDate)}</Text>
            <Text style={styles.rowLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>Cijena</Text>
            <Text style={styles.rowValue} maxFontSizeMultiplier={MAX_FONT_SCALE}>{Number(membership.price).toFixed(2)} KM</Text>
          </View>
        </>
      )}
      {error ? <ErrorMessage error={error} inline /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: spacing.px24, gap: spacing.px16, alignItems: 'center' },
  status: { ...typography.screenTitle, textAlign: 'center' },
  active: { color: colors.primary },
  inactive: { color: colors.error },
  validUntil: { ...typography.body },
  qrBox: { padding: spacing.px12, borderRadius: borderRadius.px10, backgroundColor: '#FFFFFF' },
  qr: { width: QR_SIZE, height: QR_SIZE },
  hint: { ...typography.body, textAlign: 'center' },
  card: { alignSelf: 'stretch', gap: spacing.px4, padding: spacing.px16, borderRadius: borderRadius.px10, backgroundColor: colors.surface },
  rowLabel: { ...typography.caption },
  rowValue: { ...typography.body },
});