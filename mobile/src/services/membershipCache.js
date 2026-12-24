import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

// Zadnja učitana članarina (sa QR kodom), da član može ući i bez interneta.
// Ne ide u SecureStore jer je slika QR koda prevelika za njega.
const cacheFile = () => new File(Paths.document, 'moja-clanarina.json');

export async function saveMembershipCache(userId, membership) {
  try {
    await cacheFile().write(JSON.stringify({ userId, membership }));
  } catch (e) {
    console.warn('Članarina nije sačuvana za offline prikaz:', e?.message);
  }
}

export async function loadMembershipCache(userId) {
  try {
    const file = cacheFile();
    if (!file.exists) return null;
    const saved = JSON.parse(await file.text());
    return saved.userId === userId ? saved.membership : null;
  } catch {
    return null;
  }
}

export async function clearMembershipCache() {
  try {
    const file = cacheFile();
    if (file.exists) await file.delete();
  } catch (e) {
    console.warn('Sačuvana članarina nije obrisana:', e?.message);
  }
}

// Čuva QR kod kao sliku u galeriju. Vraća false ako korisnik nije dao dozvolu.
export async function saveQrToGallery(dataUrl) {
  const { granted } = await requestPermissionsAsync(true); // true = samo upis
  if (!granted) return false;
  const file = new File(Paths.cache, 'pumpd-qr.png');
  await file.write(dataUrl.split(',')[1], { encoding: 'base64' });
  await Asset.create(file.uri);
  return true;
}
