// Test opterećenja (2.4.2): 100 istovremenih korisnika, svaki zahtjev ispod 2 s (2.4.1).
// Pokretanje i priprema baze: perf/README.md.
//
// Raspodjela korisnika (kao u stvarnoj teretani): 80 članova, 15 trenera, 5 radnika na recepciji.
// Svaki korisnik se prijavi jednom, pa ponavlja tipične radnje iz aplikacije sa pauzom 1–3 s
// između ekrana (vrijeme "razmišljanja" korisnika).
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://host.docker.internal:8080';
const LOZINKA = __ENV.LOZINKA || 'pumpd123';

export const options = {
  scenarios: {
    // Korisnici se prijavljuju tokom 30 s (kao u stvarnosti: token traje 8 h, pa se ne prijavljuju
    // svi u istoj sekundi), zatim svih 100 radi istovremeno. Prijava je namjerno spora (BCrypt,
    // ~100 ms CPU), pa bi 100 prijava u istoj sekundi na laptopu trajalo i do ~2,3 s.
    korisnici: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: Number(__ENV.KORISNIKA || 100) },
        { duration: __ENV.TRAJANJE || '2m', target: Number(__ENV.KORISNIKA || 100) },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    // 2.4.1: odziv ispod 2 s – za SVE zahtjeve, i prijavu i rad; 99 % i najsporiji
    http_req_duration: ['p(95)<2000', 'p(99)<2000', 'max<2000'],
    'http_req_duration{faza:rad}': ['p(95)<2000'],
    'http_req_duration{faza:prijava}': ['max<2000'],
    // manje od 1 % neuspjelih zahtjeva (409 kod ulaska je očekivan, vidi dolje)
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const JSON_ZAGLAVLJE = { 'Content-Type': 'application/json' };
let token = null;
let uloga = null;

function prijava() {
  const vu = __VU;
  let email;
  if (vu <= 80) {
    uloga = 'clan';
    email = `perf.clan${vu}@pumpd.local`;
  } else if (vu <= 95) {
    uloga = 'trener';
    email = `perf.trener${vu - 80}@pumpd.local`;
  } else {
    uloga = 'radnik';
    email = 'radnik@pumpd.local';
  }
  const odgovor = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email, password: LOZINKA }),
    { headers: JSON_ZAGLAVLJE, tags: { faza: 'prijava' } });
  check(odgovor, { 'prijava 200': (r) => r.status === 200 });
  token = odgovor.json('token');
}

function get(putanja, ime) {
  const r = http.get(`${BASE}${putanja}`,
    { headers: { Authorization: `Bearer ${token}` }, tags: { faza: 'rad', name: ime } });
  check(r, { [`${ime} 200`]: (x) => x.status === 200 });
  return r;
}

function danas(pomakDana = 0) {
  const d = new Date(Date.now() + pomakDana * 86400000);
  return d.toISOString().slice(0, 10);
}

function clan() {
  get('/api/membership/my-status', '2.3 clanarina');
  sleep(1 + Math.random() * 2);
  get('/api/gym/occupancy', '5.3 zauzetost');
  get(`/api/group-trainings?date=${danas(1)}`, '9.1 termini');
  sleep(1 + Math.random() * 2);
  get('/api/posts/feed', '8.1 feed');
  get('/api/notifications', '6.1 obavjestenja');
  sleep(1 + Math.random() * 2);
  const planovi = get('/api/training-plans', '3.1 planovi');
  const prvi = planovi.status === 200 ? planovi.json('0.planId') : null;
  if (prvi) {
    get(`/api/training-plans/${prvi}`, '3.2 detalji plana');
  }
  get('/api/trainers', '7.1 treneri');
  sleep(1 + Math.random() * 2);
}

function trener() {
  get('/api/trainer/schedule', '10.4 raspored');
  sleep(1 + Math.random() * 2);
  const grupe = get('/api/trainer/groups', '10.8 grupe');
  const grupa = grupe.status === 200 ? grupe.json('0.groupId') : null;
  if (grupa) {
    get(`/api/trainer/groups/${grupa}/members`, '10.9 clanovi grupe');
  }
  sleep(1 + Math.random() * 2);
  get('/api/trainer/group-requests', '10.12 zahtjevi');
  get('/api/trainer/followers', '10.3 pratioci');
  get('/api/notifications', '6.1 obavjestenja');
  sleep(1 + Math.random() * 2);
}

function radnik() {
  get('/api/worker/members', '11.1 clanovi');
  sleep(1 + Math.random() * 2);
  // skeniranje kartice slučajnog člana: ulazak pa izlazak (409 = već je unutra / nije ušao)
  const qr = JSON.stringify({ qrCode: `PERF-QR-${1 + Math.floor(Math.random() * 2000)}` });
  for (const smjer of ['entry', 'exit']) {
    const r = http.post(`${BASE}/api/worker/attendance/${smjer}`, qr, {
      headers: { ...JSON_ZAGLAVLJE, Authorization: `Bearer ${token}` },
      tags: { faza: 'rad', name: `11.${smjer === 'entry' ? 8 : 9} ${smjer}` },
      responseCallback: http.expectedStatuses(200, 409),
    });
    check(r, { [`${smjer} 200/409`]: (x) => x.status === 200 || x.status === 409 });
    sleep(1 + Math.random() * 2);
  }
  get('/api/gym/occupancy', '5.3 zauzetost');
}

export default function () {
  if (!token) {
    prijava();
  }
  if (uloga === 'clan') {
    clan();
  } else if (uloga === 'trener') {
    trener();
  } else {
    radnik();
  }
}
