-- ugovor: 2.1, 2.2 - trener, kao i član, ima godinu rođenja, težinu i visinu u profilu.
-- Težina i visina već postoje u tabeli trener (V1); dodaje se datum rođenja (kao clan.datumRodjenja).
-- Postojeći treneri dobijaju NULL (godina rođenja nije unesena).
ALTER TABLE trener ADD COLUMN datumRodjenja DATE NULL;
