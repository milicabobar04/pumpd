// Server: 'gggg-mm-dd' (LocalDate). Ekran: 'dd.mm.gggg.'
const pad = (n) => String(n).padStart(2, '0');

export function formatDate(iso) {
  if (!iso) return '–';
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return d ? `${d}.${m}.${y}.` : String(iso);
}

// 'dd.mm.gggg' ili 'dd.mm.gggg.' -> 'gggg-mm-dd'; neispravan ili nepostojeći datum -> null
export function parseDate(text) {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\.?$/.exec(String(text).trim());
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function todayIso() {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}
// Server: 'gggg-mm-ddThh:mm:ss' (LocalDateTime, lokalno vrijeme teretane bez zone).
// Ekran: 'dd.mm.gggg. u hh:mm'. Čita se kao tekst, bez new Date(), da se vrijeme ne pomjeri po zoni telefona.
export function formatDateTime(iso) {
  if (!iso) return '–';
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso));
  if (!match) return String(iso);
  const [, y, m, d, hh, mm] = match;
  return `${d}.${m}.${y}. u ${hh}:${mm}`;
}

// 'gggg-mm-dd' + n dana -> 'gggg-mm-dd' (kalendarski, po lokalnom datumu telefona)
export function addDaysIso(iso, days) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const t = new Date(y, m - 1, d + days);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

// Trenutno lokalno vrijeme kao 'gggg-mm-ddThh:mm:ss', da se može porediti sa
// LocalDateTime iz servera kao tekst (isti format, bez zone).
export function nowLocalDateTime() {
  const t = new Date();
  return `${todayIso()}T${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
}

// 'hh:mm' ili 'h:mm' -> 'hh:mm'; neispravno vrijeme -> null
export function parseTime(text) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(text).trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

// 'gggg-mm-ddThh:mm:ss' -> 'hh:mm'
export function timeOf(iso) {
  return iso ? String(iso).slice(11, 16) : '';
}

// Kraj termina: početak + trajanje u minutama -> 'hh:mm'
export function endTime(iso, minutes) {
  const [h, m] = timeOf(iso).split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
}

const WEEKDAY_NAMES = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
const WEEKDAY_SHORT = ['Ne', 'Po', 'Ut', 'Sr', 'Če', 'Pe', 'Su'];

// 0 = nedjelja ... 6 = subota, za 'gggg-mm-dd' ili 'gggg-mm-ddThh:mm:ss'
function weekdayIndex(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

// 'gggg-mm-dd...' -> 'Srijeda'
export const weekdayName = (iso) => WEEKDAY_NAMES[weekdayIndex(iso)];

// 'gggg-mm-dd...' -> 'Sr'
export const weekdayShort = (iso) => WEEKDAY_SHORT[weekdayIndex(iso)];

// Ponedjeljak sedmice u kojoj je datum, kao 'gggg-mm-dd'
export function weekStartIso(iso) {
  const day = weekdayIndex(iso);
  return addDaysIso(iso, day === 0 ? -6 : 1 - day);
}

// 'gggg-mm-dd' + n mjeseci; 31.01. + 1 = 28.02. (isto računa i server)
export function addMonthsIso(iso, months) {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const lastDay = new Date(y, m + months, 0).getDate();
  const t = new Date(y, m - 1 + months, Math.min(d, lastDay));
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

export const MONTH_NAMES = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Jun', 'Jul', 'Avgust',
  'Septembar', 'Oktobar', 'Novembar', 'Decembar'];

// Dani za sedmične termine programa; value je ono što server šalje i prima
export const DAYS = [
  { value: 'MONDAY', letter: 'P', short: 'Pon', name: 'Ponedjeljak' },
  { value: 'TUESDAY', letter: 'U', short: 'Uto', name: 'Utorak' },
  { value: 'WEDNESDAY', letter: 'S', short: 'Sri', name: 'Srijeda' },
  { value: 'THURSDAY', letter: 'Č', short: 'Čet', name: 'Četvrtak' },
  { value: 'FRIDAY', letter: 'P', short: 'Pet', name: 'Petak' },
  { value: 'SATURDAY', letter: 'S', short: 'Sub', name: 'Subota' },
  { value: 'SUNDAY', letter: 'N', short: 'Ned', name: 'Nedjelja' },
];
