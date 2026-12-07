# Performanse: odziv (2.4.1) i opterećenje od 100 korisnika (2.4.2)

Mjerenje se radi nad **privremenom bazom sa godinom podataka**, nikad nad bazom za odbranu.
Potreban je samo Docker (k6 i MySQL rade u kontejnerima).

| Fajl | Šta |
|---|---|
| `podaci.sql` | masovni podaci: 2000 članova, 30 trenera, ~150 000 dolazaka, ~10 800 termina, 80 000 obavještenja … |
| `opterecenje.js` | k6 test: 100 istovremenih korisnika (80 članova, 15 trenera, 5 radnika), sve uloge i glavni ekrani |

## Pokretanje (oko 10 minuta)

```bash
# 1. privremena baza na portu 3307
docker run -d --name pumpd-perf -e MYSQL_ROOT_PASSWORD=perf -e MYSQL_DATABASE=pumpd \
  -e TZ=Europe/Sarajevo -p 3307:3306 mysql:8.4 --log-bin-trust-function-creators=1

# 2. backend nad njom na portu 8081 (Flyway napravi šemu i seed); ostaviti da radi
cd backend
DB_URL='jdbc:mysql://localhost:3307/pumpd' DB_USER=root DB_PASSWORD=perf \
  ./mvnw spring-boot:run -Dspring-boot.run.arguments=--server.port=8081

# 3. u drugom terminalu, iz korijena projekta: masovni podaci (~30 s)
docker exec -i pumpd-perf mysql -uroot -pperf pumpd < perf/podaci.sql

# 4. test opterećenja (~3 min)
docker run --rm -i -e BASE_URL=http://host.docker.internal:8081 grafana/k6:0.54.0 run - < perf/opterecenje.js

# 5. pospremanje
docker rm -f pumpd-perf
```

Na Linuxu umjesto `host.docker.internal` dodati `--network host` i `BASE_URL=http://localhost:8081`.
Opcije testa: `-e KORISNIKA=200`, `-e TRAJANJE=5m`.

Test prolazi ako je **svaki** zahtjev (i prijava) brži od 2 s, a manje od 1 % zahtjeva ne uspije;
k6 to na kraju označi sa ✓ ili ✗ pored `http_req_duration` i `http_req_failed`.

## Rezultati (7.12.2026, MacBook sa 8 jezgara; backend, MySQL i k6 na istom računaru)

Jedan korisnik, svaka B1 ruta (medijan od 10 mjerenja): **13–122 ms**. Najsporija je lista svih
2000 članova za radnika (11.1, 122 ms).

100 istovremenih korisnika, 2,5 min, korisnici se prijavljuju tokom prvih 30 s:

| | Medijan | 95 % | 99 % | Najsporiji |
|---|---|---|---|---|
| svi zahtjevi (13 522, 0 neuspjelih) | 21 ms | 44 ms | 103 ms | 238 ms |
| prijava | 100 ms | 115 ms | 119 ms | 153 ms |
| rad u aplikaciji | 21 ms | 42 ms | 72 ms | 238 ms |

**Poznato ograničenje:** prijava namjerno troši ~100 ms procesora (BCrypt, sigurnost lozinki 2.4.3).
Ako se svih 100 korisnika prijavi u istoj sekundi, prijave na ovom laptopu traju do ~2,3 s; kad su
raspoređene (npr. 5 u sekundi), ~100 ms. Token važi 8 sati, pa se u stvarnoj upotrebi korisnici
ne prijavljuju svi istovremeno.

## Šta je urađeno za performanse

- **Migracija `V10__indeksi_za_performanse.sql`:**
  - `termin (trener, vrijeme)`: dnevni raspored trenera (10.4) čita samo termine tog dana umjesto
    svih trenerovih, a pregled termina (9.1) se ubrzao sa 21 ms na 3 ms;
  - `obavjestenje (primalac, vrijeme)`: lista obavještenja (6.1) je već poredana, bez sortiranja.
- **Broj članova jednim upitom** za sve termine u rasporedu (10.4) i sve grupe trenera (10.8),
  umjesto jednog upita po terminu (`ClanUGrupiRepository.brojClanovaMapa`).
- Ostali česti upiti (zauzetost 5.3, ulazak 11.8, feed 8.1, istorija 2.4) već koriste indekse.
