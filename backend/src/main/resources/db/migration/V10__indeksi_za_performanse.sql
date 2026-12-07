-- ---------------------------------------------------------------------
-- Indeksi za česte upite (Faza 5, 2.4.1 odziv ispod 2 s, 2.4.2 100 korisnika).
-- Izmjereno EXPLAIN ANALYZE na godini podataka (2000 članova, 30 trenera, ~10 800 termina,
-- 80 000 obavještenja). Dodaju se samo indeksi koji su smanjili broj pročitanih redova.
--
-- Svaki novi indeks počinje istom kolonom kao stari indeks stranog ključa, pa ga zamjenjuje.
-- Stari se briše u ISTOJ naredbi, tako da strani ključ nijednog trenutka nije bez indeksa.
-- ---------------------------------------------------------------------

-- termin (trener, vrijeme):
--   10.4 dnevni raspored trenera: čitao je SVE termine trenera (361) da vrati termine jednog dana;
--   9.1 pregled termina za period: za svakog trenera čitao je sve njegove termine (~11 900 redova
--       za 215 rezultata);
--   10.5/10.6 provjera preklapanja i trigger provjeri_termin(_update) iz V3: svi termini trenera.
--   Sa indeksom se čita samo traženi vremenski raspon tog trenera.
ALTER TABLE termin
    ADD INDEX termin_trener_vrijeme_idx (trener_nalog_idnalog ASC, Vrijeme ASC),
    DROP INDEX fk_termin_trener1_idx;

-- obavjestenje (primalac, vrijeme):
--   6.1 lista obavještenja je sortirana po vremenu, najnovija prva. Bez indeksa se sva
--   obavještenja korisnika čitaju i sortiraju, a njihov broj stalno raste; sa indeksom su
--   već poredana.
ALTER TABLE obavjestenje
    ADD INDEX obavjestenje_primalac_vrijeme_idx (primalac_nalog_idnalog ASC, datumVrijeme ASC),
    DROP INDEX fk_obavjestenje_nalog1_idx;
