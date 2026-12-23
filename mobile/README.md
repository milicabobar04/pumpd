# pumpd – mobilna aplikacija

React Native (Expo SDK 58) aplikacija za Android i iOS.

## Prvo pokretanje

U folderu `mobile/`:

```bash
npm install
cp .env.example .env
```

U `.env` upiši IP adresu svog računara (Windows: `ipconfig`, red „IPv4 Address“ pod „Wireless LAN adapter Wi-Fi“):

```
EXPO_PUBLIC_API_URL=http://<IP>:8080/api
```

Adresa mora završavati sa `/api`, jer servisi zovu rute bez tog prefiksa (`/auth/login`, ...),
a i slike objava (`/images/...`) se spajaju sa ovom adresom.
Telefon i računar moraju biti na istoj Wi-Fi mreži.

## Svakodnevno pokretanje

1. Pokrenuti pravi backend (Spring Boot, vidi `backend/`) tako da sluša na portu 8080.
2. U `mobile/`:

```bash
npx expo start    # QR kod skenirati u Expo Go (Android) ili kamerom (iOS)
```

Poslije izmjene `.env` ili dodavanja novih fajlova: `npx expo start -c` (čisti keš).
Android emulator: u terminalu sa Expom pritisnuti `a`.

## Prijava i odjava (Faza 1, SU-03, SU-04)

- Ekran prijave zove `POST /auth/login` i odgovor prosljeđuje u `signIn(...)` iz `AuthContext`.
  `RootNavigator` zatim sam prikazuje dio aplikacije za ulogu korisnika.
- Token i podaci o korisniku čuvaju se u `expo-secure-store` (`services/sessionStorage.js`),
  pa korisnik ostaje prijavljen i poslije zatvaranja aplikacije. Istekao JWT se briše pri pokretanju.
- Odjava (ikona u headeru) traži potvrdu, zove `POST /auth/logout` i briše sesiju sa uređaja.
  Odgovor 401 na bilo kojoj ruti odjavljuje korisnika samo na uređaju.
- Ako prijava vrati `mustChangePassword: true`, korisnik vidi samo ekran promjene lozinke
  dok je ne promijeni (`PUT /users/my-password`).

Nalozi za testiranje (`admin@`, `radnik@`, `trener1@`, `clan1@pumpd.local`, lozinka `pumpd123`)
prave se migracijom `backend/src/main/resources/db/migration/V4__seed_test_podaci.sql`.
Spisak svih demo naloga je u `backend/docs/odbrana.md`, odjeljak 5.

## Struktura

```
src/
├── components/   zajedničke komponente (Button, Card, ConfirmDialog, AppHeader, Logo)
├── context/      AuthContext: prijavljeni korisnik, token, uloga
├── navigation/   RootNavigator bira dio aplikacije po ulozi:
│                 MemberTabs i TrainerTabs (tab bar), WorkerStack i AdminStack (početni meni)
├── screens/      ekrani; common/ sadrži zajedničke i privremene ekrane
├── services/     apiClient (axios: adresa iz .env, JWT u zaglavlju, 401 -> odjava)
└── theme/        boje, fontovi, razmaci i stilovi dugmadi i kartica iz Figme
```
