-- ugovor: 9.x, 10.x - grupni programi sa fiksnim sedmičnim terminima (npr. Joga, ponedjeljak i srijeda).
-- Program je postojeća grupa: naziv, kapacitet, trener i članovi su već tu, a termina sada može biti više.
-- Član se prijavljuje na cijeli program, pa zahtjev prelazi sa termina (clan_na_terminu) na grupu.

-- ---------------------------------------------------------------------
-- grupa: period programa. Jednokratni trening (10.5) nema period, pa ostaje NULL.
-- ---------------------------------------------------------------------
ALTER TABLE grupa
    ADD COLUMN datumPocetka DATE NULL,
    ADD COLUMN datumKraja DATE NULL,
    ADD CONSTRAINT chk_grupa_period CHECK (
        (datumPocetka IS NULL AND datumKraja IS NULL)
        OR (datumPocetka IS NOT NULL AND datumKraja IS NOT NULL AND datumPocetka <= datumKraja));

-- trener grupe je isti kao trener njenog termina; popunjava se ako je u starim podacima izostao
UPDATE grupa g
JOIN (SELECT grupa_idgrupa, MIN(trener_nalog_idnalog) AS trener FROM termin GROUP BY grupa_idgrupa) t
  ON t.grupa_idgrupa = g.idgrupa
SET g.trener_nalog_idnalog = t.trener
WHERE g.trener_nalog_idnalog IS NULL;

-- ---------------------------------------------------------------------
-- raspored_programa: sedmični termini programa (dan 1 = ponedjeljak ... 7 = nedjelja)
-- ---------------------------------------------------------------------
CREATE TABLE raspored_programa (
    idraspored INT NOT NULL AUTO_INCREMENT,
    grupa_idgrupa INT NOT NULL,
    dan TINYINT NOT NULL,
    pocetak TIME NOT NULL,
    trajanje INT NOT NULL,
    PRIMARY KEY (idraspored),
    UNIQUE INDEX raspored_grupa_dan_pocetak_UNIQUE (grupa_idgrupa, dan, pocetak),
    CONSTRAINT chk_raspored_dan CHECK (dan BETWEEN 1 AND 7),
    CONSTRAINT chk_raspored_trajanje CHECK (trajanje > 0),
    CONSTRAINT fk_raspored_grupa FOREIGN KEY (grupa_idgrupa) REFERENCES grupa (idgrupa)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- prijava_na_program: najviše jedan zahtjev po članu i grupi (idprijava = requestId iz 9.2, 10.12, 10.13)
-- Nema reda = NONE, na_cekanju = PENDING, prijavljen = ACCEPTED, odbijen = REJECTED.
-- ---------------------------------------------------------------------
CREATE TABLE prijava_na_program (
    idprijava INT NOT NULL AUTO_INCREMENT,
    grupa_idgrupa INT NOT NULL,
    clan_nalog_idnalog INT NOT NULL,
    status ENUM('na_cekanju', 'prijavljen', 'odbijen') NOT NULL DEFAULT 'na_cekanju',
    datumZahtjeva DATE NULL,
    PRIMARY KEY (idprijava),
    UNIQUE INDEX prijava_grupa_clan_UNIQUE (grupa_idgrupa, clan_nalog_idnalog),
    INDEX prijava_clan_idx (clan_nalog_idnalog),
    CONSTRAINT fk_prijava_grupa FOREIGN KEY (grupa_idgrupa) REFERENCES grupa (idgrupa),
    CONSTRAINT fk_prijava_clan FOREIGN KEY (clan_nalog_idnalog) REFERENCES clan (nalog_idnalog)
) ENGINE = InnoDB;

-- Postojeći zahtjevi zadržavaju svoj requestId. Ako član ima više prijava u istoj grupi, ostaje
-- prihvaćena, pa ona na čekanju, pa najnovija. Status 'otkazao' je značio NONE, pa se ne prenosi.
INSERT INTO prijava_na_program (idprijava, grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
SELECT p.idzahtjev, p.grupa, p.clan, p.status, p.datumZahtjeva
FROM (SELECT ct.idzahtjev, t.grupa_idgrupa AS grupa, ct.clan_nalog_idnalog AS clan, ct.datumZahtjeva,
             IF(ct.status = 'prisutan', 'prijavljen', CAST(ct.status AS CHAR)) AS status,
             ROW_NUMBER() OVER (PARTITION BY t.grupa_idgrupa, ct.clan_nalog_idnalog
                                ORDER BY ct.status IN ('prijavljen', 'prisutan') DESC,
                                         ct.status = 'na_cekanju' DESC, ct.idzahtjev DESC) AS red
      FROM clan_na_terminu ct
      JOIN termin t ON t.idtermin = ct.termin_idtermin
      WHERE ct.status <> 'otkazao') p
WHERE p.red = 1;

-- član koji je u grupi uvijek ima i prihvaćenu prijavu
INSERT INTO prijava_na_program (grupa_idgrupa, clan_nalog_idnalog, status, datumZahtjeva)
SELECT cg.grupa_idgrupa, cg.clan_nalog_idnalog, 'prijavljen', cg.datumPristupanja
FROM clan_u_grupi cg
ON DUPLICATE KEY UPDATE status = 'prijavljen';

-- ---------------------------------------------------------------------
-- clan_na_terminu: od sada samo prihvaćeni članovi (istorija treninga 2.4), bez zahtjeva
-- ---------------------------------------------------------------------
DELETE FROM clan_na_terminu WHERE status NOT IN ('prijavljen', 'prisutan');

ALTER TABLE clan_na_terminu
    DROP COLUMN idzahtjev,
    DROP COLUMN datumZahtjeva,
    MODIFY COLUMN status ENUM('prijavljen', 'prisutan') NOT NULL DEFAULT 'prijavljen';
