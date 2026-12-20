-- ugovor: 2.3, 11.5, 11.6, 11.7 - cjenovnik članarina. Radnik bira tier i da li je član student, a
-- cijenu određuje server. Cijene su mjesečne (probne vrijednosti, mijenjaju se novom migracijom).
CREATE TABLE tier_clanarine (
    idtier INT NOT NULL AUTO_INCREMENT,
    naziv VARCHAR(45) NOT NULL,
    cijena DECIMAL(8, 2) NOT NULL,
    cijenaStudentska DECIMAL(8, 2) NOT NULL,
    PRIMARY KEY (idtier),
    UNIQUE INDEX naziv_tiera_UNIQUE (naziv),
    CONSTRAINT chk_tier_cijene CHECK (cijena >= 0 AND cijenaStudentska >= 0)
) ENGINE = InnoDB;

INSERT INTO tier_clanarine (naziv, cijena, cijenaStudentska) VALUES
    ('Standard', 50.00, 40.00),
    ('Plus', 70.00, 55.00),
    ('Premium', 100.00, 80.00);

-- Više članarina prema jednom tieru. Postojeće članarine ostaju bez tiera (NULL).
-- clanarina.cijena ostaje i pamti cijenu u trenutku uplate.
ALTER TABLE clanarina
    ADD COLUMN tier_clanarine_idtier INT NULL,
    ADD COLUMN studentska BOOLEAN NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT fk_clanarina_tier FOREIGN KEY (tier_clanarine_idtier) REFERENCES tier_clanarine (idtier);
