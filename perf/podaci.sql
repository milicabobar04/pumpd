-- ---------------------------------------------------------------------
-- Masovni podaci SAMO za mjerenje performansi (2.4.1, 2.4.2). Vidi perf/README.md.
-- NE pokretati na bazi za odbranu ni na razvojnoj bazi: dodaje hiljade naloga i redova.
--
-- Godina rada srednje velike teretane: 2000 članova (perf.clan1..2000@pumpd.local),
-- 30 trenera (perf.trener1..30@pumpd.local), svi sa lozinkom iz seed-a (pumpd123);
-- ~150 000 dolazaka (oko 60 članova je trenutno u teretani), ~10 800 termina sa grupama,
-- ~86 000 članova grupa, 6000 praćenja, 2500 planova, 80 000 obavještenja, 3000 objava.
-- Pokreće se jednom, nad bazom na kojoj je backend već izvršio migracije.
-- ---------------------------------------------------------------------
SET SESSION cte_max_recursion_depth = 1000000;
SET @hash = (SELECT lozinka FROM nalog WHERE email = 'clan1@pumpd.local');

-- članovi
INSERT INTO nalog (ime, prezime, email, lozinka, aktivan, moraPromijenitiLozinku)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 2000)
SELECT CONCAT('Clan', n), CONCAT('Perf', n), CONCAT('perf.clan', n, '@pumpd.local'), @hash, 1, 0 FROM s;
SET @c0 = (SELECT MIN(idnalog) FROM nalog WHERE email LIKE 'perf.clan%');
INSERT INTO clan (nalog_idnalog, tjelesnaTezina, visina, pol, datumRodjenja, qrKod)
SELECT idnalog, 60 + idnalog % 40, 160 + idnalog % 35, IF(idnalog % 2 = 0, 'musko', 'zensko'),
       DATE_SUB(CURDATE(), INTERVAL 18 + idnalog % 40 YEAR), CONCAT('PERF-QR-', idnalog - @c0 + 1)
FROM nalog WHERE email LIKE 'perf.clan%';

-- treneri
INSERT INTO nalog (ime, prezime, email, lozinka, aktivan, moraPromijenitiLozinku)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 30)
SELECT CONCAT('Trener', n), CONCAT('Perf', n), CONCAT('perf.trener', n, '@pumpd.local'), @hash, 1, 0 FROM s;
SET @t0 = (SELECT MIN(idnalog) FROM nalog WHERE email LIKE 'perf.trener%');
INSERT INTO trener (nalog_idnalog, tjelesnaTezina, visina, opis)
SELECT idnalog, 80, 180, 'Trener za mjerenje' FROM nalog WHERE email LIKE 'perf.trener%';

-- članarine: oko četvrtine istekla
INSERT INTO clanarina (vrsta, cijena, datumPocetka, datumIsteka, clan_nalog_idnalog)
SELECT NULL, 40, DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL (nalog_idnalog % 120) - 30 DAY), nalog_idnalog
FROM clan WHERE nalog_idnalog >= @c0 AND nalog_idnalog < @c0 + 2000;

-- dolasci: 75 po članu u posljednjoj godini, sa izlaskom
INSERT INTO dolazak (clan_nalog_idnalog, vrijemeUlaska, vrijemeIzlaska)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 75)
SELECT c.nalog_idnalog, x.ulaz, x.ulaz + INTERVAL (60 + c.nalog_idnalog % 60) MINUTE
FROM clan c JOIN s
JOIN LATERAL (SELECT TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL s.n * 4 + c.nalog_idnalog % 4 DAY),
                               MAKETIME(6 + (c.nalog_idnalog + s.n) % 15, (c.nalog_idnalog * 7) % 60, 0)) AS ulaz) x
WHERE c.nalog_idnalog >= @c0 AND c.nalog_idnalog < @c0 + 2000;
-- oko 60 članova je trenutno u teretani
INSERT INTO dolazak (clan_nalog_idnalog, vrijemeUlaska, vrijemeIzlaska)
SELECT nalog_idnalog, NOW() - INTERVAL (nalog_idnalog % 90) MINUTE, NULL
FROM clan WHERE nalog_idnalog >= @c0 AND nalog_idnalog < @c0 + 2000 AND nalog_idnalog % 33 = 0;

-- termini: svaki trener po jedan dnevno, od 180 dana unazad do 180 dana unaprijed (svaki sa svojom grupom)
INSERT INTO grupa (naziv, opis, maxClanova, trener_nalog_idnalog)
WITH RECURSIVE d(n) AS (SELECT -180 UNION ALL SELECT n + 1 FROM d WHERE n < 180)
SELECT CONCAT('Perf ', tr.nalog_idnalog, ' ', d.n), NULL, 10 + tr.nalog_idnalog % 6, tr.nalog_idnalog
FROM trener tr CROSS JOIN d
WHERE tr.nalog_idnalog >= @t0 AND tr.nalog_idnalog < @t0 + 30;
INSERT INTO termin (Vrijeme, Trajanje, sala, trener_nalog_idnalog, grupa_idgrupa)
SELECT TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL CAST(SUBSTRING_INDEX(g.naziv, ' ', -1) AS SIGNED) DAY),
                 MAKETIME(6 + g.trener_nalog_idnalog % 14, 0, 0)),
       60, NULL, g.trener_nalog_idnalog, g.idgrupa
FROM grupa g WHERE g.naziv LIKE 'Perf %';

-- članovi grupa: 8 po grupi, prihvaćeni (prošli termini: prisutan)
INSERT INTO clan_u_grupi (clan_nalog_idnalog, grupa_idgrupa, datumPristupanja)
WITH RECURSIVE k(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM k WHERE n < 8)
SELECT @c0 + (g.idgrupa * 37 + k.n * 251) % 2000, g.idgrupa, CURDATE()
FROM grupa g CROSS JOIN k WHERE g.naziv LIKE 'Perf %';
INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status)
SELECT t.idtermin, cg.clan_nalog_idnalog, IF(t.Vrijeme < NOW(), 'prisutan', 'prijavljen')
FROM clan_u_grupi cg JOIN termin t ON t.grupa_idgrupa = cg.grupa_idgrupa
JOIN grupa g ON g.idgrupa = cg.grupa_idgrupa WHERE g.naziv LIKE 'Perf %';
INSERT INTO prijava_na_program (grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
SELECT cg.grupa_idgrupa, cg.clan_nalog_idnalog, 'prijavljen', DATE(MIN(t.Vrijeme)) - INTERVAL 3 DAY
FROM clan_u_grupi cg JOIN termin t ON t.grupa_idgrupa = cg.grupa_idgrupa
JOIN grupa g ON g.idgrupa = cg.grupa_idgrupa WHERE g.naziv LIKE 'Perf %'
GROUP BY cg.grupa_idgrupa, cg.clan_nalog_idnalog;
-- po dva zahtjeva koja čekaju na grupama sa budućim terminom
INSERT INTO prijava_na_program (grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
WITH RECURSIVE k(n) AS (SELECT 9 UNION ALL SELECT n + 1 FROM k WHERE n < 10)
SELECT g.idgrupa, @c0 + (g.idgrupa * 37 + k.n * 251) % 2000, 'na_cekanju', CURDATE()
FROM grupa g CROSS JOIN k
WHERE g.naziv LIKE 'Perf %'
  AND EXISTS (SELECT 1 FROM termin t WHERE t.grupa_idgrupa = g.idgrupa AND t.Vrijeme > NOW());

-- praćenja: svaki član prati 3 trenera (svako deseto još čeka)
INSERT INTO pracenje (trener_nalog_idnalog, clan_nalog_idnalog, DatumPracenja, status)
WITH RECURSIVE j(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM j WHERE n < 2)
SELECT @t0 + ((c.nalog_idnalog - @c0) + j.n * 7) % 30, c.nalog_idnalog, CURDATE(),
       IF((c.nalog_idnalog + j.n) % 10 = 0, 'na_cekanju', 'aktivan')
FROM clan c CROSS JOIN j WHERE c.nalog_idnalog >= @c0 AND c.nalog_idnalog < @c0 + 2000;

-- planovi: po jedan za svakog člana i 500 trenerovih, svaki sa 5 vježbi
INSERT INTO plan_treninga (naziv, opis, datumKreiranja, trener_nalog_idnalog, clan_nalog_idnalog, trajanjeMinuta)
SELECT CONCAT('Plan ', nalog_idnalog), NULL, CURDATE(), NULL, nalog_idnalog, 60
FROM clan WHERE nalog_idnalog >= @c0 AND nalog_idnalog < @c0 + 2000;
INSERT INTO plan_treninga (naziv, opis, datumKreiranja, trener_nalog_idnalog, clan_nalog_idnalog, trajanjeMinuta)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 500)
SELECT CONCAT('Trenerov plan ', n), NULL, CURDATE(), @t0 + n % 30, NULL, 45 FROM s;
INSERT INTO vjezba (naziv, opis)
WITH RECURSIVE k(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM k WHERE n < 5)
SELECT CONCAT('Vjezba ', k.n), CONCAT('perf:', p.idplanTreninga) FROM plan_treninga p CROSS JOIN k
WHERE p.naziv LIKE 'Plan %' OR p.naziv LIKE 'Trenerov plan %';
INSERT INTO vjezba_u_treningu (vjezba_idvjezba, plan_treninga_idplanTreninga, brojSerija, brojPonavljanja)
SELECT v.idvjezba, CAST(SUBSTRING(v.opis, 6) AS UNSIGNED), 4, 10 FROM vjezba v WHERE v.opis LIKE 'perf:%';

-- obavještenja: 40 po članu
INSERT INTO obavjestenje (sadrzaj, datumVrijeme, primalac_nalog_idnalog, posiljalac_nalog_idnalog, procitano)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 40)
SELECT CONCAT('Obavjestenje ', s.n), NOW() - INTERVAL s.n * 9 HOUR, c.nalog_idnalog, NULL, s.n > 3
FROM clan c CROSS JOIN s WHERE c.nalog_idnalog >= @c0 AND c.nalog_idnalog < @c0 + 2000;

-- objave: 100 po treneru
INSERT INTO objava (sadrzaj, vrijeme, slikaPath, trener_nalog_idnalog)
WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 100)
SELECT CONCAT('Objava ', s.n), NOW() - INTERVAL s.n * 30 HOUR, NULL, tr.nalog_idnalog
FROM trener tr CROSS JOIN s WHERE tr.nalog_idnalog >= @t0 AND tr.nalog_idnalog < @t0 + 30;

ANALYZE TABLE nalog, clan, trener, clanarina, dolazak, grupa, termin, clan_u_grupi, clan_na_terminu, prijava_na_program,
              pracenje, plan_treninga, vjezba, vjezba_u_treningu, obavjestenje, objava;
