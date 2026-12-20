package org.etf.pumpd;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

/**
 * V13 nad bazom koja već ima zahtjeve po terminu: zahtjevi prelaze na grupu i zadržavaju requestId,
 * a poslije toga se demo podaci (R__) učitavaju dva puta bez greške i bez duplikata.
 */
@Testcontainers(disabledWithoutDocker = true)
class MigracijaProgramaIntegracioniTest {

    @Container
    private static final MySQLContainer BAZA = new MySQLContainer("mysql:8.4")
            .withCommand("--log-bin-trust-function-creators=1");

    private static Flyway flyway(String verzija, String... lokacije) {
        return Flyway.configure().dataSource(BAZA.getJdbcUrl(), BAZA.getUsername(), BAZA.getPassword())
                .baselineOnMigrate(true).baselineVersion("0").locations(lokacije).target(verzija).load();
    }

    @Test
    void zahtjeviPrelazeNaGrupuSaIstimBrojem() {
        JdbcTemplate jdbc = new JdbcTemplate(
                new DriverManagerDataSource(BAZA.getJdbcUrl(), BAZA.getUsername(), BAZA.getPassword()));
        flyway("12", "classpath:db/migration").migrate();

        int termin = jdbc.queryForObject("SELECT t.idtermin FROM termin t JOIN grupa g ON g.idgrupa = t.grupa_idgrupa "
                + "WHERE g.naziv = 'Jutarnji trening'", Integer.class);
        int grupa = jdbc.queryForObject("SELECT grupa_idgrupa FROM termin WHERE idtermin = ?", Integer.class, termin);
        jdbc.update("INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status, datumZahtjeva) "
                + "SELECT ?, idnalog, 'otkazao', CURDATE() FROM nalog WHERE email = 'clan5@pumpd.local'", termin);
        // ista grupa, drugi termin: clan3 je tamo odbijen (na prvom čeka), clan1 čeka (na prvom je prihvaćen)
        jdbc.update("INSERT INTO termin (Vrijeme, Trajanje, trener_nalog_idnalog, grupa_idgrupa) "
                + "SELECT Vrijeme + INTERVAL 70 DAY, 60, trener_nalog_idnalog, grupa_idgrupa FROM termin WHERE idtermin = ?", termin);
        jdbc.update("INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status, datumZahtjeva) "
                + "SELECT (SELECT MAX(idtermin) FROM termin), idnalog, IF(email = 'clan3@pumpd.local', 'odbijen', 'na_cekanju'), CURDATE() "
                + "FROM nalog WHERE email IN ('clan1@pumpd.local', 'clan3@pumpd.local')");
        String stari = "SELECT CONCAT(ct.idzahtjev, ' ', n.email, ' ', IF(ct.status = 'prisutan', 'prijavljen', ct.status)) "
                + "FROM clan_na_terminu ct JOIN nalog n ON n.idnalog = ct.clan_nalog_idnalog "
                + "WHERE ct.status <> 'otkazao' AND ct.termin_idtermin <> (SELECT MAX(idtermin) FROM termin) ORDER BY ct.idzahtjev";
        List<String> ocekivano = jdbc.queryForList(stari, String.class);

        flyway("13", "classpath:db/migration").migrate();

        assertEquals(ocekivano, jdbc.queryForList("SELECT CONCAT(p.idprijava, ' ', n.email, ' ', p.status) "
                + "FROM prijava_na_program p JOIN nalog n ON n.idnalog = p.clan_nalog_idnalog ORDER BY p.idprijava", String.class));
        assertEquals(3, broj(jdbc, "prijava_na_program WHERE grupa_idgrupa = " + grupa));
        assertEquals(2, broj(jdbc, "clan_na_terminu WHERE termin_idtermin = " + termin));
        assertEquals(0, broj(jdbc, "clan_u_grupi cg LEFT JOIN prijava_na_program p ON p.grupa_idgrupa = cg.grupa_idgrupa "
                + "AND p.clan_nalog_idnalog = cg.clan_nalog_idnalog AND p.status = 'prijavljen' WHERE p.idprijava IS NULL"));

        // demo podaci nakon V13, pa ponovo (Flyway ih ponavlja kad se fajl promijeni)
        Flyway demo = flyway("latest", "classpath:db/migration", "classpath:db/demo");
        demo.migrate();
        assertEquals(2, broj(jdbc, "grupa WHERE datumPocetka IS NOT NULL"));
        assertEquals(4, broj(jdbc, "raspored_programa"));
        int termina = broj(jdbc, "termin");
        int prijava = broj(jdbc, "prijava_na_program");
        int naTerminima = broj(jdbc, "clan_na_terminu");
        jdbc.update("UPDATE flyway_schema_history SET checksum = 0 WHERE version IS NULL AND script LIKE 'R\\_\\_%'");
        demo.migrate();
        assertEquals(2, broj(jdbc, "grupa WHERE datumPocetka IS NOT NULL"));
        assertEquals(termina, broj(jdbc, "termin"));
        assertEquals(prijava, broj(jdbc, "prijava_na_program"));
        assertEquals(naTerminima, broj(jdbc, "clan_na_terminu"));
    }

    private static int broj(JdbcTemplate jdbc, String odakle) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + odakle, Integer.class);
    }
}
