-- ---------------------------------------------------------------------
-- Demo podaci za odbranu (Faza 5). Učitavaju se SAMO u profilu "demo" (application-demo.properties),
-- poslije svih migracija iz db/migration. Testovi ih ne vide: oni rade nad seed podacima iz V4.
--
-- Ponovljiva Flyway migracija (R__): izvršava se nakon svih verzija, i ponovo kad se ovaj fajl
-- promijeni. Zato je svaki upis zaštićen sa NOT EXISTS: ponovno izvršavanje ne pravi duplikate.
-- Datumi su relativni u odnosu na dan kada se baza napravi, pa su podaci uvijek "aktuelni".
--
-- Svi nalozi imaju lozinku pumpd123 (kao seed iz V4). Spisak naloga: docs/odbrana.md, odjeljak 5.
-- ---------------------------------------------------------------------

SET @lozinka = '$2a$10$v1AZ6pp.ouikgmlNzl/i/OD.yRm78webOYds5oq4UbLtI9amFA6S2';

-- ---------------------------------------------------------------------
-- Osobe: treneri, članovi (br = redni broj za raspodjelu ispod) i radnik
-- istek_dana: članarina ističe za toliko dana (0 = danas, negativno = istekla, NULL = nema članarinu);
-- mjesečna ističe najviše 30 dana od danas (uplata je mjesec ranije, pa nije u budućnosti), > 100 = godišnja
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_osoba;
CREATE TEMPORARY TABLE demo_osoba (
    email     VARCHAR(100) NOT NULL PRIMARY KEY,
    ime       VARCHAR(45)  NOT NULL,
    prezime   VARCHAR(45)  NOT NULL,
    uloga     VARCHAR(10)  NOT NULL,
    br        INT          NULL,
    tezina    DECIMAL(5,2) NULL,
    visina    DECIMAL(5,2) NULL,
    pol       VARCHAR(10)  NULL,
    rodjen    DATE         NULL,
    opis      VARCHAR(500) NULL,
    istek_dana INT         NULL
);

INSERT INTO demo_osoba VALUES
    ('nikola.jovanovic@pumpd.local', 'Nikola', 'Jovanović', 'trener', 1, 88, 186, 'musko', '1990-03-14',
     'Trener snage i kondicije sa 8 godina iskustva. Specijalnost: slobodni tegovi i pravilna tehnika.', NULL),
    ('maja.ilic@pumpd.local',        'Maja',   'Ilić',      'trener', 2, 58, 168, 'zensko', '1992-07-22',
     'Instruktorica joge i mobilnosti. Časovi za početnike i napredne, fokus na disanju i fleksibilnosti.', NULL),
    ('stefan.maric@pumpd.local',     'Stefan', 'Marić',     'trener', 3, 82, 180, 'musko', '1989-01-09',
     'CrossFit trener (CF-L2). Intenzivni funkcionalni treninzi u malim grupama.', NULL),
    ('jelena.savic@pumpd.local',     'Jelena', 'Savić',     'trener', 4, 60, 170, 'zensko', '1994-10-03',
     'Pilates i core trening, vježbe za zdrava leđa i oporavak nakon povreda.', NULL),
    ('damir.hodzic@pumpd.local',     'Damir',  'Hodžić',    'trener', 5, 85, 182, 'musko', '1987-05-30',
     'Bivši takmičar u boksu. Boks i kondicioni treninzi: tehnika udaraca, rad na vreći i izdržljivost.', NULL),
    ('ivana.peric@pumpd.local',      'Ivana',  'Perić',     'trener', 6, 57, 166, 'zensko', '1995-02-11',
     'Kardio i HIIT treninzi, priprema za trke na 5 i 10 km.', NULL),
    ('vuk.stankovic@pumpd.local',    'Vuk',    'Stanković', 'trener', 7, 79, 178, 'musko', '1991-09-27',
     'Funkcionalni trening i mobilnost, rad sa rekreativcima i starijima od 50 godina.', NULL),

    ('ana.kovacevic@pumpd.local',   'Ana',   'Kovačević', 'clan', 1,  62, 168, 'zensko', '1996-05-12', NULL, 25),
    ('luka.babic@pumpd.local',      'Luka',  'Babić',     'clan', 2,  84, 183, 'musko',  '1993-11-02', NULL, 20),
    ('sara.nikolic@pumpd.local',    'Sara',  'Nikolić',   'clan', 3,  57, 165, 'zensko', '2000-02-28', NULL, 28),
    ('filip.djuric@pumpd.local',    'Filip', 'Đurić',     'clan', 4,  91, 188, 'musko',  '1988-07-19', NULL, 12),
    ('mia.stojanovic@pumpd.local',  'Mia',   'Stojanović','clan', 5,  55, 162, 'zensko', '1999-09-05', NULL, 200),
    ('igor.vukovic@pumpd.local',    'Igor',  'Vuković',   'clan', 6,  95, 181, 'musko',  '1985-01-23', NULL, 5),
    ('tea.markovic@pumpd.local',    'Tea',   'Marković',  'clan', 7,  60, 171, 'zensko', '2002-04-14', NULL, 30),
    ('dario.popovic@pumpd.local',   'Dario', 'Popović',   'clan', 8,  78, 179, 'musko',  '1997-12-01', NULL, 22),
    ('lana.tomic@pumpd.local',      'Lana',  'Tomić',     'clan', 9,  59, 166, 'zensko', '1994-06-30', NULL, 0),
    ('ivan.ristic@pumpd.local',     'Ivan',  'Ristić',    'clan', 10, 86, 184, 'musko',  '1991-08-08', NULL, 3),
    ('nina.kostic@pumpd.local',     'Nina',  'Kostić',    'clan', 11, 63, 169, 'zensko', '1998-03-17', NULL, -10),
    ('boris.lazic@pumpd.local',     'Boris', 'Lazić',     'clan', 12, 90, 177, 'musko',  '1980-10-10', NULL, NULL),

    ('dragana.radic@pumpd.local',   'Dragana', 'Radić',   'radnik', NULL, NULL, NULL, NULL, NULL, NULL, NULL);

INSERT INTO nalog (ime, prezime, email, lozinka, aktivan, moraPromijenitiLozinku)
SELECT o.ime, o.prezime, o.email, @lozinka, 1, 0
FROM demo_osoba o
WHERE NOT EXISTS (SELECT 1 FROM nalog n WHERE n.email = o.email);

INSERT INTO trener (nalog_idnalog, tjelesnaTezina, visina, opis, datumRodjenja)
SELECT n.idnalog, o.tezina, o.visina, o.opis, o.rodjen
FROM demo_osoba o JOIN nalog n ON n.email = o.email
WHERE o.uloga = 'trener' AND NOT EXISTS (SELECT 1 FROM trener t WHERE t.nalog_idnalog = n.idnalog);

-- qrKod se ne navodi: baza ga sama generiše (podrazumijevana vrijednost iz V2)
INSERT INTO clan (nalog_idnalog, tjelesnaTezina, visina, pol, datumRodjenja)
SELECT n.idnalog, o.tezina, o.visina, o.pol, o.rodjen
FROM demo_osoba o JOIN nalog n ON n.email = o.email
WHERE o.uloga = 'clan' AND NOT EXISTS (SELECT 1 FROM clan c WHERE c.nalog_idnalog = n.idnalog);

INSERT INTO zaposleni (nalog_idnalog)
SELECT n.idnalog FROM demo_osoba o JOIN nalog n ON n.email = o.email
WHERE o.uloga = 'radnik' AND NOT EXISTS (SELECT 1 FROM zaposleni z WHERE z.nalog_idnalog = n.idnalog);
INSERT INTO radnik (zaposleni_nalog_idnalog)
SELECT n.idnalog FROM demo_osoba o JOIN nalog n ON n.email = o.email
WHERE o.uloga = 'radnik' AND NOT EXISTS (SELECT 1 FROM radnik r WHERE r.zaposleni_nalog_idnalog = n.idnalog);

-- članarine: mjesečna (godišnja za Miu), uplaćena mjesec dana prije isteka
INSERT INTO clanarina (vrsta, cijena, datumPocetka, datumIsteka, clan_nalog_idnalog)
SELECT IF(o.istek_dana > 100, 'godisnja', 'mjesecna'), IF(o.istek_dana > 100, 400, 40),
       DATE_SUB(DATE_ADD(CURDATE(), INTERVAL o.istek_dana DAY), INTERVAL IF(o.istek_dana > 100, 12, 1) MONTH),
       DATE_ADD(CURDATE(), INTERVAL o.istek_dana DAY), n.idnalog
FROM demo_osoba o JOIN nalog n ON n.email = o.email
WHERE o.uloga = 'clan' AND o.istek_dana IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM clanarina c WHERE c.clan_nalog_idnalog = n.idnalog);

-- mjesečne članarine su po cjenovniku (V12): Standard, Plus ili Premium, a Sara i Tea su studentkinje.
-- Cijena se upisuje iz tiera. Godišnja (Mia) ostaje van cjenovnika. Samo članarine bez tiera.
UPDATE clanarina c
JOIN nalog n ON n.idnalog = c.clan_nalog_idnalog
JOIN demo_osoba o ON o.email = n.email
JOIN tier_clanarine t ON t.naziv = ELT(1 + o.br % 3, 'Plus', 'Standard', 'Premium')
SET c.tier_clanarine_idtier = t.idtier,
    c.studentska = (o.br IN (3, 7)),
    c.cijena = IF(o.br IN (3, 7), t.cijenaStudentska, t.cijena)
WHERE o.uloga = 'clan' AND c.vrsta = 'mjesecna' AND c.tier_clanarine_idtier IS NULL;

-- pomoćne tabele: id trenera i članova po rednom broju
DROP TEMPORARY TABLE IF EXISTS demo_trener;
CREATE TEMPORARY TABLE demo_trener AS
SELECT o.br, n.idnalog AS id FROM demo_osoba o JOIN nalog n ON n.email = o.email WHERE o.uloga = 'trener';
DROP TEMPORARY TABLE IF EXISTS demo_clan;
CREATE TEMPORARY TABLE demo_clan AS
SELECT o.br, n.idnalog AS id, o.ime FROM demo_osoba o JOIN nalog n ON n.email = o.email WHERE o.uloga = 'clan';

-- ---------------------------------------------------------------------
-- Praćenje: svaki član prati dva trenera; Nina i Boris čekaju odobrenje
-- ---------------------------------------------------------------------
INSERT INTO pracenje (trener_nalog_idnalog, clan_nalog_idnalog, DatumPracenja, status)
SELECT t.id, c.id, DATE_SUB(CURDATE(), INTERVAL 30 - c.br DAY), 'aktivan'
FROM demo_clan c JOIN demo_trener t ON t.br IN (1 + c.br % 4, 1 + (c.br + 1) % 4)
WHERE c.br <= 10
  AND NOT EXISTS (SELECT 1 FROM pracenje p WHERE p.trener_nalog_idnalog = t.id AND p.clan_nalog_idnalog = c.id);
INSERT INTO pracenje (trener_nalog_idnalog, clan_nalog_idnalog, DatumPracenja, status)
SELECT t.id, c.id, CURDATE(), 'na_cekanju'
FROM demo_clan c JOIN demo_trener t ON t.br = c.br - 10
WHERE c.br IN (11, 12)
  AND NOT EXISTS (SELECT 1 FROM pracenje p WHERE p.trener_nalog_idnalog = t.id AND p.clan_nalog_idnalog = c.id);
-- novi treneri (5–7): svaki član prati i jednog od njih
INSERT INTO pracenje (trener_nalog_idnalog, clan_nalog_idnalog, DatumPracenja, status)
SELECT t.id, c.id, DATE_SUB(CURDATE(), INTERVAL 20 - c.br DAY), 'aktivan'
FROM demo_clan c JOIN demo_trener t ON t.br = 5 + c.br % 3
WHERE c.br <= 10
  AND NOT EXISTS (SELECT 1 FROM pracenje p WHERE p.trener_nalog_idnalog = t.id AND p.clan_nalog_idnalog = c.id);

-- ---------------------------------------------------------------------
-- Recenzije
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_recenzija;
CREATE TEMPORARY TABLE demo_recenzija (clan_br INT, trener_br INT, ocjena INT, komentar VARCHAR(500), dana_unazad INT);
INSERT INTO demo_recenzija VALUES
    (1, 2, 5, 'Odličan trener, tehnika mi se mnogo popravila.', 12),
    (4, 1, 5, 'Najbolji trening snage u gradu, sve je dobro objašnjeno.', 9),
    (2, 3, 4, 'Dinamični treninzi, ponekad malo prebrzo za početnike.', 7),
    (6, 3, 3, 'Dobro je, ali grupe su ponekad prevelike.', 6),
    (3, 4, 5, 'Leđa me više ne bole, toplo preporučujem.', 5),
    (7, 4, 4, 'Korisne vježbe za core, prijatna atmosfera.', 4),
    (5, 2, 5, 'Maja je strpljiva i sve jasno pokaže. Joga za početnike je super!', 3),
    (8, 1, 4, 'Dobro organizovani treninzi, uvijek počinju na vrijeme.', 2),
    (9, 5, 5, 'Boks trening je najbolji kardio koji sam probala. Damir sve strpljivo objasni.', 8),
    (6, 5, 4, 'Dobra tehnika i atmosfera, tempo je ponekad prebrz.', 3),
    (1, 6, 5, 'Ivana me pripremila za moju prvu trku na 5 km!', 6),
    (10, 6, 4, 'HIIT je naporan, ali se vidi napredak već nakon dvije sedmice.', 1),
    (4, 7, 5, 'Vuk svakome prilagodi vježbe, odlično za povratak nakon pauze.', 5),
    (7, 7, 5, 'Mobilnost poslije posla mi je spasila leđa.', 2);
INSERT INTO recenzija (ocjena, komentar, trener_nalog_idnalog, datum, clan_nalog_idnalog)
SELECT r.ocjena, r.komentar, t.id, DATE_SUB(CURDATE(), INTERVAL r.dana_unazad DAY), c.id
FROM demo_recenzija r JOIN demo_clan c ON c.br = r.clan_br JOIN demo_trener t ON t.br = r.trener_br
WHERE NOT EXISTS (SELECT 1 FROM recenzija x WHERE x.trener_nalog_idnalog = t.id AND x.clan_nalog_idnalog = c.id);

-- ---------------------------------------------------------------------
-- Termini grupnih treninga: sedmični raspored, dvije sedmice unazad i dvije unaprijed,
-- plus dva termina večeras. Svaki termin ima svoju grupu.
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_raspored;
CREATE TEMPORARY TABLE demo_raspored (trener_br INT, dan INT, pocetak TIME, trajanje INT, naziv VARCHAR(45), opis VARCHAR(500), kapacitet INT);
INSERT INTO demo_raspored VALUES
    (1, 1, '07:00', 60, 'Jutarnja snaga',       'Osnovne vježbe sa šipkom za sve nivoe.', 10),
    (1, 3, '18:00', 60, 'Snaga – gornji dio',   'Potisak, veslanje i zgibovi u malim grupama.', 8),
    (1, 5, '07:00', 60, 'Jutarnja snaga',       'Osnovne vježbe sa šipkom za sve nivoe.', 10),
    (2, 2, '18:30', 75, 'Joga za početnike',    'Spora joga, bez predznanja.', 12),
    (2, 4, '09:00', 60, 'Mobilnost',            'Istezanje i pokretljivost zglobova.', 10),
    (2, 6, '10:00', 75, 'Vinyasa joga',         'Dinamična joga uz disanje.', 12),
    (3, 1, '19:00', 60, 'CrossFit WOD',         'Trening dana: snaga, izdržljivost i gimnastika.', 12),
    (3, 4, '19:00', 60, 'CrossFit WOD',         'Trening dana: snaga, izdržljivost i gimnastika.', 12),
    (4, 2, '08:00', 50, 'Pilates core',         'Stabilnost trupa i držanje.', 8),
    (4, 5, '17:30', 50, 'Pilates za leđa',      'Vježbe za zdrava leđa.', 8),
    (5, 2, '19:00', 60, 'Boks za početnike',    'Osnove stava, udaraca i rada na vreći.', 10),
    (5, 6, '11:00', 60, 'Boks kondicija',       'Intervalni rad na vreći i preskakanje užeta.', 12),
    (6, 1, '06:30', 45, 'HIIT jutro',           'Kratki intenzivni intervali za početak dana.', 14),
    (6, 3, '18:30', 45, 'Kardio miks',          'Traka, bicikl i veslanje u krugovima.', 14),
    (7, 4, '17:00', 60, 'Funkcionalni trening', 'Pokreti iz svakodnevnog života sa tegovima i trakama.', 10),
    (7, 5, '10:00', 50, 'Mobilnost 50+',        'Lagana mobilnost i ravnoteža za starije.', 8);

DROP TEMPORARY TABLE IF EXISTS demo_termin;
CREATE TEMPORARY TABLE demo_termin (
    rb       INT AUTO_INCREMENT PRIMARY KEY,
    kljuc    VARCHAR(60),
    trener_id INT, vrijeme DATETIME, trajanje INT, naziv VARCHAR(45), opis VARCHAR(500), kapacitet INT
);
INSERT INTO demo_termin (kljuc, trener_id, vrijeme, trajanje, naziv, opis, kapacitet)
SELECT CONCAT('__demo:', t.id, ':', DATE_FORMAT(x.vrijeme, '%Y%m%d%H%i')), t.id, x.vrijeme, r.trajanje, r.naziv, r.opis, r.kapacitet
FROM demo_raspored r JOIN demo_trener t ON t.br = r.trener_br
JOIN (SELECT -2 AS sedmica UNION ALL SELECT -1 UNION ALL SELECT 0 UNION ALL SELECT 1) s
JOIN LATERAL (SELECT TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL s.sedmica * 7 + r.dan DAY), r.pocetak) AS vrijeme) x
ORDER BY x.vrijeme;
-- dva termina večeras (da raspored za danas nije prazan)
INSERT INTO demo_termin (kljuc, trener_id, vrijeme, trajanje, naziv, opis, kapacitet)
SELECT CONCAT('__demo:', t.id, ':', DATE_FORMAT(TIMESTAMP(CURDATE(), v.pocetak), '%Y%m%d%H%i')), t.id,
       TIMESTAMP(CURDATE(), v.pocetak), v.trajanje, v.naziv, v.opis, v.kapacitet
FROM (SELECT 2 AS trener_br, TIME('20:00') AS pocetak, 60 AS trajanje, 'Večernja joga' AS naziv,
             'Opuštajuća joga za kraj dana.' AS opis, 12 AS kapacitet
      UNION ALL SELECT 3, TIME('20:30'), 60, 'CrossFit WOD', 'Trening dana: snaga, izdržljivost i gimnastika.', 12) v
JOIN demo_trener t ON t.br = v.trener_br;

-- grupa sa privremenom oznakom u opisu, da se poveže sa svojim terminom
INSERT INTO grupa (naziv, opis, maxClanova, trener_nalog_idnalog)
SELECT d.naziv, d.kljuc, d.kapacitet, d.trener_id
FROM demo_termin d
WHERE NOT EXISTS (SELECT 1 FROM termin t WHERE t.trener_nalog_idnalog = d.trener_id AND t.Vrijeme = d.vrijeme)
  AND NOT EXISTS (SELECT 1 FROM grupa g WHERE g.opis = d.kljuc);
INSERT INTO termin (Vrijeme, Trajanje, sala, trener_nalog_idnalog, grupa_idgrupa)
SELECT d.vrijeme, d.trajanje, NULL, d.trener_id, g.idgrupa
FROM demo_termin d JOIN grupa g ON g.opis = d.kljuc
WHERE NOT EXISTS (SELECT 1 FROM termin t WHERE t.grupa_idgrupa = g.idgrupa)
ORDER BY d.vrijeme;

-- prijave: prošli termini 5 prisutnih; budući 3 prijavljena, 1 čeka, a svaki treći ima i 1 odbijen zahtjev
DROP TEMPORARY TABLE IF EXISTS demo_upis;
CREATE TEMPORARY TABLE demo_upis AS
SELECT d.kljuc, c.id AS clan_id,
       CASE WHEN d.vrijeme < NOW() THEN 'prisutan'
            WHEN k.n <= 2 THEN 'prijavljen'
            WHEN k.n = 3 THEN 'na_cekanju'
            ELSE 'odbijen' END AS status,
       DATE(d.vrijeme) - INTERVAL 3 DAY AS datum
FROM demo_termin d
JOIN (SELECT 0 AS n UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4) k
JOIN demo_clan c ON c.br = 1 + (d.rb * 3 + k.n * 7) % 10
WHERE (d.vrijeme < NOW()) OR k.n <= 3 OR (k.n = 4 AND d.rb % 3 = 0);

INSERT INTO clan_u_grupi (clan_nalog_idnalog, grupa_idgrupa, datumPristupanja)
SELECT u.clan_id, g.idgrupa, LEAST(u.datum, CURDATE())
FROM demo_upis u JOIN grupa g ON g.opis = u.kljuc
WHERE u.status IN ('prisutan', 'prijavljen')
  AND NOT EXISTS (SELECT 1 FROM clan_u_grupi x WHERE x.clan_nalog_idnalog = u.clan_id AND x.grupa_idgrupa = g.idgrupa);
INSERT INTO prijava_na_program (grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
SELECT g.idgrupa, u.clan_id, IF(u.status = 'prisutan', 'prijavljen', u.status), LEAST(u.datum, CURDATE())
FROM demo_upis u JOIN grupa g ON g.opis = u.kljuc
WHERE NOT EXISTS (SELECT 1 FROM prijava_na_program x WHERE x.grupa_idgrupa = g.idgrupa AND x.clan_nalog_idnalog = u.clan_id);
INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status)
SELECT t.idtermin, u.clan_id, u.status
FROM demo_upis u JOIN grupa g ON g.opis = u.kljuc JOIN termin t ON t.grupa_idgrupa = g.idgrupa
WHERE u.status IN ('prisutan', 'prijavljen')
  AND NOT EXISTS (SELECT 1 FROM clan_na_terminu x WHERE x.termin_idtermin = t.idtermin AND x.clan_nalog_idnalog = u.clan_id);

-- privremena oznaka se zamjenjuje pravim opisom
UPDATE grupa g JOIN demo_termin d ON g.opis = d.kljuc SET g.opis = d.opis;

-- ---------------------------------------------------------------------
-- Programi sa fiksnim sedmičnim terminima: počeli prije dvije sedmice, traju još osam.
-- Prijavljena su tri člana (na sve termine), a jedan čeka odobrenje. Ponovno izvršavanje
-- preskače program koji trener već ima, kao i termin koji bi se preklopio sa nekim njegovim.
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_program;
CREATE TEMPORARY TABLE demo_program (
    trener_br INT, naziv VARCHAR(45), opis VARCHAR(500), kapacitet INT,
    dan1 INT, dan2 INT, pocetak TIME, trajanje INT, grupa_id INT NULL
);
INSERT INTO demo_program (trener_br, naziv, opis, kapacitet, dan1, dan2, pocetak, trajanje) VALUES
    (2, 'Joga program',    'Joga dva puta sedmično, za sve nivoe.',       12, 1, 3, '12:30', 60),
    (4, 'Pilates program', 'Pilates dva puta sedmično, jačanje trupa.',    8, 2, 4, '12:30', 50),
    (5, 'Boks program',    'Tehnika i kondicija, ponedjeljak i četvrtak uveče.', 10, 1, 4, '20:00', 60),
    (6, 'Trčanje 5 km',    'Priprema za trku na 5 km, utorkom i petkom ujutro.', 15, 2, 5, '07:30', 45);
DELETE p FROM demo_program p JOIN demo_trener t ON t.br = p.trener_br
JOIN grupa g ON g.trener_nalog_idnalog = t.id AND g.naziv = p.naziv AND g.datumPocetka IS NOT NULL;

INSERT INTO grupa (naziv, opis, maxClanova, trener_nalog_idnalog, datumPocetka, datumKraja)
SELECT p.naziv, p.opis, p.kapacitet, t.id, CURDATE() - INTERVAL 14 DAY, CURDATE() + INTERVAL 56 DAY
FROM demo_program p JOIN demo_trener t ON t.br = p.trener_br;
UPDATE demo_program p JOIN demo_trener t ON t.br = p.trener_br
JOIN grupa g ON g.trener_nalog_idnalog = t.id AND g.naziv = p.naziv AND g.datumPocetka IS NOT NULL
SET p.grupa_id = g.idgrupa;

INSERT INTO raspored_programa (grupa_idgrupa, dan, pocetak, trajanje)
SELECT p.grupa_id, IF(k.n = 1, p.dan1, p.dan2), p.pocetak, p.trajanje
FROM demo_program p CROSS JOIN (SELECT 1 AS n UNION ALL SELECT 2) k;
INSERT INTO termin (Vrijeme, Trajanje, sala, trener_nalog_idnalog, grupa_idgrupa)
SELECT x.vrijeme, p.trajanje, NULL, t.id, p.grupa_id
FROM demo_program p JOIN demo_trener t ON t.br = p.trener_br
JOIN (WITH RECURSIVE dani(n) AS (SELECT -14 UNION ALL SELECT n + 1 FROM dani WHERE n < 56) SELECT n FROM dani) d
JOIN LATERAL (SELECT TIMESTAMP(CURDATE() + INTERVAL d.n DAY, p.pocetak) AS vrijeme) x
WHERE WEEKDAY(x.vrijeme) + 1 IN (p.dan1, p.dan2)
  AND NOT EXISTS (SELECT 1 FROM termin z WHERE z.trener_nalog_idnalog = t.id
                  AND x.vrijeme < z.Vrijeme + INTERVAL z.Trajanje MINUTE
                  AND x.vrijeme + INTERVAL p.trajanje MINUTE > z.Vrijeme)
ORDER BY x.vrijeme;

INSERT INTO prijava_na_program (grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
SELECT p.grupa_id, c.id, IF(c.br = p.trener_br + 3, 'na_cekanju', 'prijavljen'),
       IF(c.br = p.trener_br + 3, CURDATE(), CURDATE() - INTERVAL 16 DAY)
FROM demo_program p JOIN demo_clan c ON c.br BETWEEN p.trener_br AND p.trener_br + 3;
INSERT INTO clan_u_grupi (clan_nalog_idnalog, grupa_idgrupa, datumPristupanja)
SELECT x.clan_nalog_idnalog, x.grupa_idgrupa, CURDATE() - INTERVAL 15 DAY
FROM prijava_na_program x JOIN demo_program p ON p.grupa_id = x.grupa_idgrupa
WHERE x.status = 'prijavljen';
INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status)
SELECT t.idtermin, cg.clan_nalog_idnalog, IF(t.Vrijeme < NOW(), 'prisutan', 'prijavljen')
FROM demo_program p JOIN termin t ON t.grupa_idgrupa = p.grupa_id
JOIN clan_u_grupi cg ON cg.grupa_idgrupa = p.grupa_id;

-- ---------------------------------------------------------------------
-- Dolasci: posljednjih 30 dana (članovi sa članarinom), a troje je trenutno u teretani
-- ---------------------------------------------------------------------
INSERT INTO dolazak (clan_nalog_idnalog, vrijemeUlaska, vrijemeIzlaska)
SELECT c.id, x.ulaz, x.ulaz + INTERVAL (60 + c.br * 3) MINUTE
FROM demo_clan c
JOIN (WITH RECURSIVE dani(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM dani WHERE n < 30) SELECT n FROM dani) d
JOIN LATERAL (SELECT TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL d.n DAY), ADDTIME('16:00:00', SEC_TO_TIME(c.br * 13 * 60))) AS ulaz) x
WHERE c.br <= 10 AND (d.n + c.br) % 3 = 0
  AND NOT EXISTS (SELECT 1 FROM dolazak z WHERE z.clan_nalog_idnalog = c.id AND z.vrijemeUlaska = x.ulaz);
INSERT INTO dolazak (clan_nalog_idnalog, vrijemeUlaska, vrijemeIzlaska)
SELECT c.id, NOW() - INTERVAL (c.br * 9) MINUTE, NULL
FROM demo_clan c
WHERE c.br IN (2, 5, 8)
  AND NOT EXISTS (SELECT 1 FROM dolazak z WHERE z.clan_nalog_idnalog = c.id AND z.vrijemeIzlaska IS NULL
                  AND z.vrijemeUlaska >= CURDATE());

-- ---------------------------------------------------------------------
-- Planovi treninga (trenerovi i članovi), svaki sa vježbama
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_plan;
CREATE TEMPORARY TABLE demo_plan (kljuc VARCHAR(30), vlasnik VARCHAR(10), vlasnik_br INT, naziv VARCHAR(45), opis VARCHAR(500), trajanje INT);
INSERT INTO demo_plan VALUES
    ('p1', 'trener', 1, 'Početni plan snage',   'Tri puta sedmično, 8 sedmica. Težinu povećavati postepeno.', 60),
    ('p2', 'trener', 3, 'Kondicija 3x sedmično','Funkcionalni krug za izdržljivost.', 45),
    ('p3', 'trener', 2, 'Jutarnja mobilnost',   'Kratka rutina za svako jutro.', 20),
    ('p4', 'clan',   1, 'Moj plan – noge',      'Ponedjeljak i četvrtak.', 60),
    ('p5', 'clan',   2, 'Gornji dio tijela',    NULL, 50),
    ('p6', 'clan',   3, 'Kardio i core',        'Prije posla, 3 puta sedmično.', 40),
    ('p7', 'trener', 5, 'Boks – osnovna kondicija', 'Tri puta sedmično, 6 sedmica.', 45),
    ('p8', 'trener', 6, 'Plan za prvih 5 km',   'Tri puta sedmično; trčanje se svake sedmice produži za 5 minuta.', 40),
    ('p9', 'trener', 7, 'Mobilnost za cijelo tijelo', 'Svaki dan, 15–20 minuta.', 20),
    ('p10','clan',   4, 'Snaga – 3 dana',       'Ponedjeljak, srijeda i petak.', 70),
    ('p11','clan',   5, 'Joga kod kuće',        'Kratka rutina za dane bez treninga.', 30),
    ('p12','clan',   7, 'Kardio za početnike',  NULL, 35);
-- minuta: kardio vježba se izražava u minutama (V11), tada su serije i ponavljanja prazni
DROP TEMPORARY TABLE IF EXISTS demo_plan_vjezba;
CREATE TEMPORARY TABLE demo_plan_vjezba (plan_kljuc VARCHAR(30), rb INT, naziv VARCHAR(45), serije INT, ponavljanja INT, minuta INT);
INSERT INTO demo_plan_vjezba VALUES
    ('p1', 1, 'Čučanj', 4, 8, NULL), ('p1', 2, 'Bench press', 4, 8, NULL), ('p1', 3, 'Mrtvo dizanje', 3, 5, NULL),
    ('p1', 4, 'Zgibovi', 3, 8, NULL), ('p1', 5, 'Plank (sekunde)', 3, 45, NULL),
    ('p2', 1, 'Burpees', 5, 15, NULL), ('p2', 2, 'Box jump', 4, 10, NULL), ('p2', 3, 'Kettlebell swing', 4, 15, NULL),
    ('p2', 4, 'Wall ball', 3, 20, NULL),
    ('p3', 1, 'Mačka-krava', 2, 10, NULL), ('p3', 2, 'Svjetski najbolji istezanje', 2, 6, NULL),
    ('p3', 3, 'Rotacija kukova', 2, 10, NULL),
    ('p4', 1, 'Čučanj', 4, 10, NULL), ('p4', 2, 'Iskorak', 3, 12, NULL), ('p4', 3, 'Leg press', 4, 12, NULL),
    ('p4', 4, 'Podizanje na prste', 4, 15, NULL),
    ('p5', 1, 'Bench press', 4, 8, NULL), ('p5', 2, 'Veslanje sa šipkom', 4, 10, NULL),
    ('p5', 3, 'Potisak iznad glave', 3, 10, NULL), ('p5', 4, 'Biceps pregib', 3, 12, NULL),
    ('p6', 1, 'Traka za trčanje', NULL, NULL, 20), ('p6', 2, 'Plank (sekunde)', 3, 40, NULL),
    ('p6', 3, 'Ruski twist', 3, 20, NULL),
    ('p7', 1, 'Preskakanje užeta', NULL, NULL, 10), ('p7', 2, 'Rad na vreći (rundi od 3 min)', 5, 1, NULL),
    ('p7', 3, 'Senčni boks', NULL, NULL, 6), ('p7', 4, 'Sklekovi', 3, 15, NULL), ('p7', 5, 'Trbušnjaci', 3, 20, NULL),
    ('p8', 1, 'Zagrijavanje (hodanje)', NULL, NULL, 5), ('p8', 2, 'Lagano trčanje', NULL, NULL, 20),
    ('p8', 3, 'Iskoraci u hodu', 2, 12, NULL), ('p8', 4, 'Istezanje listova', 2, 10, NULL),
    ('p9', 1, 'Otvaranje grudnog koša', 2, 10, NULL), ('p9', 2, 'Duboki čučanj sa zadržavanjem', 3, 5, NULL),
    ('p9', 3, 'Rotacija trupa', 2, 10, NULL), ('p9', 4, 'Istezanje zadnje lože', 2, 8, NULL),
    ('p10', 1, 'Čučanj', 5, 5, NULL), ('p10', 2, 'Bench press', 5, 5, NULL), ('p10', 3, 'Mrtvo dizanje', 3, 5, NULL),
    ('p10', 4, 'Zgibovi', 3, 8, NULL),
    ('p11', 1, 'Pozdrav suncu', 3, 5, NULL), ('p11', 2, 'Ratnik II', 2, 4, NULL), ('p11', 3, 'Opuštanje (savasana)', NULL, NULL, 5),
    ('p12', 1, 'Sobni bicikl', NULL, NULL, 15), ('p12', 2, 'Veslački ergometar', NULL, NULL, 10),
    ('p12', 3, 'Brzo hodanje na traci', NULL, NULL, 10);

INSERT INTO plan_treninga (naziv, opis, datumKreiranja, trener_nalog_idnalog, clan_nalog_idnalog, trajanjeMinuta)
SELECT p.naziv, p.opis, DATE_SUB(CURDATE(), INTERVAL 10 DAY),
       IF(p.vlasnik = 'trener', t.id, NULL), IF(p.vlasnik = 'clan', c.id, NULL), p.trajanje
FROM demo_plan p
LEFT JOIN demo_trener t ON p.vlasnik = 'trener' AND t.br = p.vlasnik_br
LEFT JOIN demo_clan c ON p.vlasnik = 'clan' AND c.br = p.vlasnik_br
WHERE NOT EXISTS (SELECT 1 FROM plan_treninga x WHERE x.naziv = p.naziv
                  AND (x.trener_nalog_idnalog = t.id OR x.clan_nalog_idnalog = c.id));

DROP TEMPORARY TABLE IF EXISTS demo_plan_id;
CREATE TEMPORARY TABLE demo_plan_id AS
SELECT p.kljuc, x.idplanTreninga AS id
FROM demo_plan p
LEFT JOIN demo_trener t ON p.vlasnik = 'trener' AND t.br = p.vlasnik_br
LEFT JOIN demo_clan c ON p.vlasnik = 'clan' AND c.br = p.vlasnik_br
JOIN plan_treninga x ON x.naziv = p.naziv AND (x.trener_nalog_idnalog = t.id OR x.clan_nalog_idnalog = c.id);

-- svaka vježba plana ima svoj red u tabeli vjezba (kao u aplikaciji); privremena oznaka u opisu
INSERT INTO vjezba (naziv, opis)
SELECT v.naziv, CONCAT('__demo_plan:', pi.id, ':', v.rb)
FROM demo_plan_vjezba v JOIN demo_plan_id pi ON pi.kljuc = v.plan_kljuc
WHERE NOT EXISTS (SELECT 1 FROM vjezba_u_treningu x WHERE x.plan_treninga_idplanTreninga = pi.id)
ORDER BY pi.id, v.rb;
INSERT INTO vjezba_u_treningu (vjezba_idvjezba, plan_treninga_idplanTreninga, brojSerija, brojPonavljanja, trajanjeMinuta)
SELECT x.idvjezba, pi.id, v.serije, v.ponavljanja, v.minuta
FROM demo_plan_vjezba v JOIN demo_plan_id pi ON pi.kljuc = v.plan_kljuc
JOIN vjezba x ON x.opis = CONCAT('__demo_plan:', pi.id, ':', v.rb);
UPDATE vjezba SET opis = NULL WHERE opis LIKE '\_\_demo\_plan:%';

-- ---------------------------------------------------------------------
-- Objave trenera i sačuvane objave
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS demo_objava;
CREATE TEMPORARY TABLE demo_objava (trener_br INT, sati_unazad INT, sadrzaj VARCHAR(500));
INSERT INTO demo_objava VALUES
    (1, 20,  'Savjet sedmice: prije čučnja uvijek 5 minuta zagrijavanja kukova i skočnih zglobova.'),
    (1, 90,  'Od sljedeće sedmice "Snaga – gornji dio" ima dva mjesta više. Prijave u aplikaciji!'),
    (1, 200, 'Pravilan doručak prije jutarnjeg treninga: lagano, sat vremena ranije.'),
    (2, 30,  'Večeras večernja joga u 20:00 – ponesite svoju prostirku ako imate.'),
    (2, 120, 'Disanje je pola joge: 4 sekunde udah, 4 sekunde izdah.'),
    (2, 260, 'Hvala svima na odličnoj prvoj sedmici "Joge za početnike"!'),
    (3, 10,  'WOD za večeras: 21-15-9 kettlebell swing i burpees. Vidimo se u 20:30!'),
    (3, 140, 'Ne zaboravite da se istegnete poslije treninga, sutra će vam biti zahvalni mišići.'),
    (3, 300, 'Novi rekord grupe u veslanju na 500 m: 1:32. Bravo!'),
    (4, 60,  'Pet minuta dnevno za leđa: mačka-krava, ptica-pas i plank na koljenima.'),
    (4, 180, 'Pilates core u utorak počinje u 08:00 umjesto u 08:15.'),
    (4, 400, 'Novi Pilates program: dva puta sedmično u podne. Prijave su otvorene u aplikaciji.'),
    (5, 15,  'Boks za početnike: rukavice imamo u teretani, ponesite samo bandaže.'),
    (5, 110, 'Tri runde po tri minute na vreći sagore više kalorija nego pola sata na traci.'),
    (5, 230, 'Otvoren je Boks program ponedjeljkom i četvrtkom u 20:00. Mjesta su ograničena!'),
    (6, 25,  'Plan za prvih 5 km je u aplikaciji: tri treninga sedmično, osam sedmica.'),
    (6, 95,  'HIIT jutro sutra u 06:30. Doručak poslije treninga, ne prije!'),
    (6, 210, 'Bravo svima koji su istrčali gradsku trku na 5 km! Sljedeći cilj: 10 km.'),
    (6, 330, 'Savjet: tempo laganog trčanja je onaj u kojem još možete pričati.'),
    (7, 40,  'Pet minuta mobilnosti ujutro vrijedi više od sat vremena istezanja jednom sedmično.'),
    (7, 160, 'Mobilnost 50+ u petak u 10:00 – idealno za početak vježbanja u bilo kojim godinama.'),
    (7, 280, 'Funkcionalni trening: učimo pravilno podizanje tereta sa poda, za teretanu i za svakodnevni život.'),
    (3, 360, 'CrossFit WOD sada i ponedjeljkom i četvrtkom u 19:00. Vidimo se!');
INSERT INTO objava (sadrzaj, vrijeme, slikaPath, trener_nalog_idnalog)
SELECT o.sadrzaj, NOW() - INTERVAL o.sati_unazad HOUR, NULL, t.id
FROM demo_objava o JOIN demo_trener t ON t.br = o.trener_br
WHERE NOT EXISTS (SELECT 1 FROM objava x WHERE x.trener_nalog_idnalog = t.id AND x.sadrzaj = o.sadrzaj);

INSERT INTO sacuvana_objava (clan_nalog_idnalog, objava_idobjava, datumCuvanja)
SELECT c.id, o.idobjava, CURDATE()
FROM demo_clan c JOIN objava o ON o.trener_nalog_idnalog = (SELECT id FROM demo_trener WHERE br = 1 + c.br % 4)
WHERE c.br IN (1, 3, 5)
  AND o.idobjava = (SELECT MAX(o2.idobjava) FROM objava o2 WHERE o2.trener_nalog_idnalog = o.trener_nalog_idnalog)
  AND NOT EXISTS (SELECT 1 FROM sacuvana_objava s WHERE s.clan_nalog_idnalog = c.id AND s.objava_idobjava = o.idobjava);

-- ---------------------------------------------------------------------
-- Obavještenja
-- ---------------------------------------------------------------------
INSERT INTO obavjestenje (sadrzaj, datumVrijeme, primalac_nalog_idnalog, posiljalac_nalog_idnalog, procitano)
SELECT CONCAT('Dobrodošli u Pumpd, ', c.ime, '! Vaš nalog je spreman.'), NOW() - INTERVAL 30 DAY, c.id, NULL, 1
FROM demo_clan c
WHERE NOT EXISTS (SELECT 1 FROM obavjestenje x WHERE x.primalac_nalog_idnalog = c.id AND x.sadrzaj LIKE 'Dobrodošli u Pumpd%');
INSERT INTO obavjestenje (sadrzaj, datumVrijeme, primalac_nalog_idnalog, posiljalac_nalog_idnalog, procitano)
SELECT CONCAT('Vaša članarina ističe ', DATE_FORMAT(cl.datumIsteka, '%d.%m.%Y.'), ' Produžite je na recepciji.'),
       NOW() - INTERVAL 2 HOUR, c.id, NULL, 0
FROM demo_clan c JOIN clanarina cl ON cl.clan_nalog_idnalog = c.id
WHERE cl.datumIsteka BETWEEN CURDATE() AND CURDATE() + INTERVAL 5 DAY
  AND NOT EXISTS (SELECT 1 FROM obavjestenje x WHERE x.primalac_nalog_idnalog = c.id AND x.sadrzaj LIKE 'Vaša članarina ističe%');

-- ---------------------------------------------------------------------
-- Prijavljeni problemi (administrator)
-- ---------------------------------------------------------------------
INSERT INTO problem (naslov, opis, status, vrijeme, nalog_idnalog, administrator_zaposleni_nalog_idnalog)
SELECT p.naslov, p.opis, p.status, NOW() - INTERVAL p.sati HOUR,
       (SELECT id FROM demo_clan WHERE br = p.clan_br), NULL
FROM (SELECT 'Pokvarena traka za trčanje br. 3' AS naslov, 'Traka staje nakon par minuta i pokazuje grešku E4.' AS opis,
             'neobradjen' AS status, 5 AS sati, 2 AS clan_br
      UNION ALL SELECT 'Nema tople vode u ženskoj svlačionici', 'Od jutros se tuševi ne griju.', 'u_obradi', 28, 3
      UNION ALL SELECT 'Klima u sali za jogu', 'Klima uređaj je preglasan tokom časa.', 'obradjen', 96, 7) p
WHERE NOT EXISTS (SELECT 1 FROM problem x WHERE x.naslov = p.naslov);

DROP TEMPORARY TABLE IF EXISTS demo_osoba, demo_trener, demo_clan, demo_recenzija, demo_raspored, demo_termin,
    demo_upis, demo_plan, demo_plan_vjezba, demo_plan_id, demo_objava;
