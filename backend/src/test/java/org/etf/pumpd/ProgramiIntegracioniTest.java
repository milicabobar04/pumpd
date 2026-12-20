package org.etf.pumpd;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.etf.pumpd.dto.ProgramZahtjev;
import org.etf.pumpd.dto.TerminProgramaDto;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.service.ProgramTreneraService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.jayway.jsonpath.JsonPath;

/**
 * Programi sa fiksnim sedmičnim terminima, od pravljenja do ukidanja, nad pravom MySQL bazom u Dockeru.
 * Svaki test pravi svog trenera i svoje članove. Program počinje sljedećeg ponedjeljka, pa broj termina
 * ne zavisi od dana kada se test izvršava.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(MySqlTestKonfiguracija.class)
@Testcontainers(disabledWithoutDocker = true)
class ProgramiIntegracioniTest {

    private static final String SEED_LOZINKA = "pumpd123";
    private static final String PROGRAMI = "/api/trainer/programs";
    private static final AtomicInteger BROJAC = new AtomicInteger();
    private static final DateTimeFormatter DATUM = DateTimeFormatter.ofPattern("dd.MM.yyyy.");
    private static final String PON_SRI = """
            [{"dayOfWeek":"WEDNESDAY","startTime":"18:00","durationMinutes":60},
             {"dayOfWeek":"MONDAY","startTime":"07:30","durationMinutes":45}]""";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ProgramTreneraService programService;

    private String admin;
    private String radnik;
    private Korisnik trener;
    private LocalDate ponedjeljak;

    private record Korisnik(int id, String token) {
    }

    @BeforeEach
    void pripremi() throws Exception {
        admin = prijava("admin@pumpd.local", SEED_LOZINKA);
        radnik = prijava("radnik@pumpd.local", SEED_LOZINKA);
        trener = noviTrener();
        ponedjeljak = LocalDate.now().plusDays(1);
        while (ponedjeljak.getDayOfWeek() != DayOfWeek.MONDAY) {
            ponedjeljak = ponedjeljak.plusDays(1);
        }
    }

    // ------------------------------------------------------------ pomoćne metode

    private String prijava(String email, String lozinka) throws Exception {
        return JsonPath.read(mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, lozinka)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    private ResultActions zahtjev(MockHttpServletRequestBuilder builder, String token, String tijelo) throws Exception {
        builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (tijelo != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(tijelo);
        }
        return mockMvc.perform(builder);
    }

    private static String email(String prefiks) {
        return prefiks + "." + System.nanoTime() + "." + BROJAC.incrementAndGet() + "@mail.com";
    }

    private Korisnik noviTrener() throws Exception {
        String email = email("trener");
        String odgovor = zahtjev(post("/api/admin/trainers"), admin,
                "{\"name\":\"Programski\",\"surname\":\"Trener\",\"email\":\"%s\"}".formatted(email))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Korisnik(JsonPath.read(odgovor, "$.trainerId"), prijava(email, JsonPath.read(odgovor, "$.temporaryPassword")));
    }

    private Korisnik noviClan(String ime) throws Exception {
        String email = email("clan");
        String odgovor = zahtjev(post("/api/worker/members"), radnik,
                "{\"name\":\"%s\",\"surname\":\"Test\",\"email\":\"%s\"}".formatted(ime, email))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Korisnik(JsonPath.read(odgovor, "$.memberId"), prijava(email, JsonPath.read(odgovor, "$.temporaryPassword")));
    }

    private static String tijelo(String naziv, int kapacitet, LocalDate od, LocalDate doDatuma, String raspored) {
        return "{\"name\":\"%s\",\"maxMembers\":%d,\"startDate\":\"%s\",\"endDate\":\"%s\",\"schedule\":%s}"
                .formatted(naziv, kapacitet, od, doDatuma, raspored);
    }

    /** Joga ponedjeljkom 07:30 i srijedom 18:00, tri sedmice (6 termina). */
    private int joga(int kapacitet) throws Exception {
        return JsonPath.read(zahtjev(post(PROGRAMI), trener.token(),
                tijelo("Joga", kapacitet, ponedjeljak, ponedjeljak.plusDays(20), PON_SRI))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.sessionCount").value(6))
                .andReturn().getResponse().getContentAsString(), "$.programId");
    }

    private ResultActions izmijeni(int idPrograma, String naziv, int kapacitet, LocalDate kraj) throws Exception {
        return zahtjev(put(PROGRAMI + "/" + idPrograma), trener.token(),
                "{\"name\":\"%s\",\"maxMembers\":%d,\"endDate\":\"%s\"}".formatted(naziv, kapacitet, kraj));
    }

    private ResultActions programi(String token) throws Exception {
        return zahtjev(get("/api/programs?trainerId=" + trener.id()), token, null).andExpect(status().isOk());
    }

    private List<LocalDateTime> vremena(int idPrograma) {
        return jdbc.queryForList("SELECT Vrijeme FROM termin WHERE grupa_idgrupa = ? ORDER BY Vrijeme",
                LocalDateTime.class, idPrograma);
    }

    private List<Integer> idTermina(int idPrograma) {
        return jdbc.queryForList("SELECT idtermin FROM termin WHERE grupa_idgrupa = ? ORDER BY Vrijeme",
                Integer.class, idPrograma);
    }

    private int naTerminima(int idPrograma, Korisnik clan) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM clan_na_terminu ct JOIN termin t ON t.idtermin = ct.termin_idtermin "
                + "WHERE t.grupa_idgrupa = ? AND ct.clan_nalog_idnalog = ?", Integer.class, idPrograma, clan.id());
    }

    private int posalji(int idPrograma, Korisnik clan) throws Exception {
        return JsonPath.read(zahtjev(post("/api/group-trainings/" + idTermina(idPrograma).get(0) + "/enrollment"),
                clan.token(), null).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.requestId");
    }

    private Korisnik prihvacenClan(int idPrograma, String ime) throws Exception {
        Korisnik clan = noviClan(ime);
        zahtjev(patch("/api/trainer/group-requests/" + posalji(idPrograma, clan)), trener.token(),
                "{\"status\":\"ACCEPTED\"}").andExpect(status().isOk());
        return clan;
    }

    /** Posljednje obavještenje i ukupan broj, da se vidi da promjena programa šalje tačno jedno. */
    private void posljednjeObavjestenje(Korisnik clan, int ukupno, String tekst) {
        List<String> sva = jdbc.queryForList("SELECT sadrzaj FROM obavjestenje WHERE primalac_nalog_idnalog = ? "
                + "ORDER BY idobavjestenje", String.class, clan.id());
        assertEquals(ukupno, sva.size(), sva.toString());
        assertEquals(tekst, sva.get(ukupno - 1));
    }

    /** Pomjera prvi termin u prošlost, kao da je program već počeo. */
    private int prviTerminUProslost(int idPrograma) {
        int prvi = idTermina(idPrograma).get(0);
        jdbc.update("UPDATE termin SET Vrijeme = ? WHERE idtermin = ?", LocalDate.now().minusDays(7).atTime(7, 30), prvi);
        jdbc.update("UPDATE grupa SET datumPocetka = ? WHERE idgrupa = ?", LocalDate.now().minusDays(7), idPrograma);
        return prvi;
    }

    // ------------------------------------------------------------ pravljenje i pregled

    @Test
    void programPraviSveTermineIVidiSeUPregledima() throws Exception {
        int id = joga(10);

        assertEquals(List.of(ponedjeljak.atTime(7, 30), ponedjeljak.plusDays(2).atTime(18, 0),
                ponedjeljak.plusDays(7).atTime(7, 30), ponedjeljak.plusDays(9).atTime(18, 0),
                ponedjeljak.plusDays(14).atTime(7, 30), ponedjeljak.plusDays(16).atTime(18, 0)), vremena(id));
        Korisnik clan = noviClan("Gost");
        programi(clan.token()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].programId").value(id))
                .andExpect(jsonPath("$[0].name").value("Joga"))
                .andExpect(jsonPath("$[0].trainerName").value("Programski Trener"))
                .andExpect(jsonPath("$[0].startDate").value(ponedjeljak.toString()))
                .andExpect(jsonPath("$[0].endDate").value(ponedjeljak.plusDays(20).toString()))
                .andExpect(jsonPath("$[0].schedule[*].dayOfWeek", contains("MONDAY", "WEDNESDAY")))
                .andExpect(jsonPath("$[0].schedule[*].startTime", contains("07:30", "18:00")))
                .andExpect(jsonPath("$[0].schedule[*].durationMinutes", contains(45, 60)))
                .andExpect(jsonPath("$[0].nextSessionId").value(idTermina(id).get(0)))
                .andExpect(jsonPath("$[0].nextSessionTime").value(ponedjeljak + "T07:30:00"))
                .andExpect(jsonPath("$[0].enrolledCount").value(0))
                .andExpect(jsonPath("$[0].maxMembers").value(10))
                .andExpect(jsonPath("$[0].enrollmentStatus").value("NONE"));
        for (String token : List.of(radnik, trener.token())) {
            programi(token).andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].enrollmentStatus").doesNotExist());
        }

        // jednokratni trening ostaje moguć i nije program
        zahtjev(post("/api/trainer/group-trainings"), trener.token(), """
                {"name":"Radionica","startTime":"%sT10:00:00","durationMinutes":60,"maxMembers":5}
                """.formatted(ponedjeljak.plusDays(5))).andExpect(status().isCreated());
        programi(clan.token()).andExpect(jsonPath("$.length()").value(1));
        zahtjev(get("/api/group-trainings?trainerId=" + trener.id()), clan.token(), null)
                .andExpect(jsonPath("$[*].isProgram", contains(true, true, false, true, true, true, true)));
        // trener: jedan red po grupi, sa prvim sljedećim terminom
        zahtjev(get("/api/trainer/groups"), trener.token(), null)
                .andExpect(jsonPath("$[*].name", contains("Joga", "Radionica")))
                .andExpect(jsonPath("$[*].isProgram", contains(true, false)))
                .andExpect(jsonPath("$[0].sessionId").value(idTermina(id).get(0)));
    }

    @Test
    void clanSePrijavljujeNaCijeliProgram() throws Exception {
        int id = joga(1);
        Korisnik clan = noviClan("Ana");
        int idZahtjeva = posalji(id, clan);
        programi(clan.token()).andExpect(jsonPath("$[0].enrollmentStatus").value("PENDING"));
        zahtjev(get("/api/trainer/group-requests"), trener.token(), null)
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].isProgram").value(true));
        zahtjev(patch("/api/trainer/group-requests/" + idZahtjeva), trener.token(), "{\"status\":\"ACCEPTED\"}")
                .andExpect(status().isOk());

        assertEquals(6, naTerminima(id, clan));
        programi(clan.token()).andExpect(jsonPath("$[0].enrollmentStatus").value("ACCEPTED"))
                .andExpect(jsonPath("$[0].enrolledCount").value(1));
        zahtjev(get("/api/group-trainings?trainerId=" + trener.id()), clan.token(), null)
                .andExpect(jsonPath("$[*].enrollmentStatus", everyItem(is("ACCEPTED"))));
        zahtjev(get("/api/trainer/schedule?date=" + ponedjeljak), trener.token(), null)
                .andExpect(jsonPath("$[0].isProgram").value(true)).andExpect(jsonPath("$[0].enrolledCount").value(1));
    }

    @Test
    void preklapanjeSaTerminomTreneraNePraviNista() throws Exception {
        LocalDate srijeda = ponedjeljak.plusDays(9);
        zahtjev(post("/api/trainer/group-trainings"), trener.token(), """
                {"name":"Radionica","startTime":"%sT18:30:00","durationMinutes":60,"maxMembers":5}
                """.formatted(srijeda)).andExpect(status().isCreated());

        zahtjev(post(PROGRAMI), trener.token(), tijelo("Joga", 10, ponedjeljak, ponedjeljak.plusDays(20), PON_SRI))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(containsString("Termin " + DATUM.format(srijeda)
                        + " u 18:00 se preklapa sa terminom \"Radionica\"")));

        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM termin WHERE trener_nalog_idnalog = ?", Integer.class, trener.id()));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM grupa WHERE trener_nalog_idnalog = ?", Integer.class, trener.id()));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "[]", "[null]",
            "[{\"dayOfWeek\":\"PONEDJELJAK\",\"startTime\":\"18:00\",\"durationMinutes\":60}]",
            "[{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"25:00\",\"durationMinutes\":60}]",
            "[{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"18:00\",\"durationMinutes\":10}]",
            "[{\"startTime\":\"18:00\",\"durationMinutes\":60}]",
            // isti termin dvaput, preklapanje istog dana i preko ponoći sa nedjelje na ponedjeljak
            "[{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"18:00\",\"durationMinutes\":60},{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"18:00\",\"durationMinutes\":60}]",
            "[{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"18:30\",\"durationMinutes\":60},{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"18:00\",\"durationMinutes\":60}]",
            "[{\"dayOfWeek\":\"MONDAY\",\"startTime\":\"00:15\",\"durationMinutes\":60},{\"dayOfWeek\":\"SUNDAY\",\"startTime\":\"23:30\",\"durationMinutes\":60}]"})
    void neispravanRasporedJe400(String raspored) throws Exception {
        zahtjev(post(PROGRAMI), trener.token(), tijelo("Joga", 10, ponedjeljak, ponedjeljak.plusDays(20), raspored))
                .andExpect(status().isBadRequest());
    }

    @Test
    void neispravanPeriodJe400ATacnoSestMjeseciProlazi() throws Exception {
        LocalDate jucer = LocalDate.now().minusDays(1);
        for (String tijelo : List.of(
                tijelo("Joga", 10, jucer, ponedjeljak, PON_SRI),
                tijelo("Joga", 10, ponedjeljak, ponedjeljak.minusDays(1), PON_SRI),
                tijelo("Joga", 10, ponedjeljak, ponedjeljak.plusMonths(6).plusDays(1), PON_SRI),
                tijelo("Joga", 10, ponedjeljak.plusDays(3), ponedjeljak.plusDays(4), PON_SRI),   // četvrtak i petak
                tijelo(" ", 10, ponedjeljak, ponedjeljak.plusDays(20), PON_SRI),
                tijelo("Joga", 0, ponedjeljak, ponedjeljak.plusDays(20), PON_SRI))) {
            zahtjev(post(PROGRAMI), trener.token(), tijelo).andExpect(status().isBadRequest());
        }
        zahtjev(post(PROGRAMI), trener.token(), tijelo("Joga", 10, ponedjeljak, ponedjeljak.plusMonths(6), PON_SRI))
                .andExpect(status().isCreated());
    }

    @Test
    void istovremenoPravljenjeIstogProgramaUspijevaJednom() throws Exception {
        ProgramZahtjev program = new ProgramZahtjev("Joga", 10, ponedjeljak, ponedjeljak.plusDays(20),
                List.of(new TerminProgramaDto(DayOfWeek.MONDAY, LocalTime.of(18, 0), 60)));
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService niti = Executors.newFixedThreadPool(2);
        try {
            List<Future<Boolean>> rezultati = List.of(niti.submit(() -> pokusaj(start, program)),
                    niti.submit(() -> pokusaj(start, program)));
            start.countDown();
            int uspjesnih = 0;
            for (Future<Boolean> rezultat : rezultati) {
                uspjesnih += rezultat.get(30, TimeUnit.SECONDS) ? 1 : 0;
            }
            assertEquals(1, uspjesnih);
        } finally {
            niti.shutdownNow();
        }
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM termin WHERE trener_nalog_idnalog = ?", Integer.class, trener.id()));
    }

    private boolean pokusaj(CountDownLatch start, ProgramZahtjev program) throws InterruptedException {
        start.await();
        try {
            programService.kreiraj(trener.id(), program);
            return true;
        } catch (KonfliktException e) {
            return false;
        }
    }

    // ------------------------------------------------------------ izmjena

    @Test
    void produzenjeUpisujeClanoveNaNoveTermineASkracivanjeIhBrise() throws Exception {
        int id = joga(5);
        Korisnik clan = prihvacenClan(id, "Ana");
        LocalDate kraj = ponedjeljak.plusDays(27);

        izmijeni(id, "Joga", 5, kraj).andExpect(status().isOk());
        assertEquals(8, vremena(id).size());
        assertEquals(ponedjeljak.plusDays(23).atTime(18, 0), vremena(id).get(7));
        assertEquals(8, naTerminima(id, clan));
        posljednjeObavjestenje(clan, 2, "Program \"Joga\" je produzen do " + DATUM.format(kraj));

        izmijeni(id, "Joga", 5, ponedjeljak.plusDays(7)).andExpect(status().isOk());
        assertEquals(3, vremena(id).size());
        assertEquals(3, naTerminima(id, clan));
        posljednjeObavjestenje(clan, 3, "Program \"Joga\" je skracen i traje do " + DATUM.format(ponedjeljak.plusDays(7)));

        izmijeni(id, "Joga za sve", 8, ponedjeljak.plusDays(7)).andExpect(status().isOk());
        programi(clan.token()).andExpect(jsonPath("$[0].name").value("Joga za sve"))
                .andExpect(jsonPath("$[0].maxMembers").value(8))
                .andExpect(jsonPath("$[0].endDate").value(ponedjeljak.plusDays(7).toString()));
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM obavjestenje WHERE primalac_nalog_idnalog = ?",
                Integer.class, clan.id()), "naziv i kapacitet ne šalju obavještenje");
    }

    @Test
    void neispravnaIzmjenaNeMijenjaProgram() throws Exception {
        int id = joga(5);
        prihvacenClan(id, "Ana");
        prihvacenClan(id, "Bora");
        LocalDate kraj = ponedjeljak.plusDays(20);

        izmijeni(id, "Joga", 1, kraj).andExpect(status().isConflict());                      // dva člana
        izmijeni(id, "Joga", 5, ponedjeljak.minusDays(1)).andExpect(status().isBadRequest());
        izmijeni(id, "Joga", 5, LocalDate.now().plusMonths(7)).andExpect(status().isBadRequest());
        zahtjev(post("/api/trainer/group-trainings"), trener.token(), """
                {"name":"Radionica","startTime":"%sT07:00:00","durationMinutes":60,"maxMembers":5}
                """.formatted(ponedjeljak.plusDays(21))).andExpect(status().isCreated());
        izmijeni(id, "Novi naziv", 9, kraj.plusDays(7)).andExpect(status().isConflict());      // preklapanje

        assertEquals(6, vremena(id).size());
        programi(radnik).andExpect(jsonPath("$[0].name").value("Joga")).andExpect(jsonPath("$[0].maxMembers").value(5))
                .andExpect(jsonPath("$[0].endDate").value(kraj.toString()));
    }

    @Test
    void tudjiINepostojeciProgram() throws Exception {
        int id = joga(5);
        String drugi = noviTrener().token();
        String izmjena = "{\"name\":\"X\",\"maxMembers\":5,\"endDate\":\"" + ponedjeljak.plusDays(20) + "\"}";
        zahtjev(put(PROGRAMI + "/" + id), drugi, izmjena).andExpect(status().isForbidden());
        zahtjev(delete(PROGRAMI + "/" + id), drugi, null).andExpect(status().isForbidden());
        zahtjev(put(PROGRAMI + "/999999"), drugi, izmjena).andExpect(status().isNotFound());

        // grupa jednokratnog treninga nije program
        int grupa = JsonPath.read(zahtjev(post("/api/trainer/group-trainings"), trener.token(), """
                {"name":"Radionica","startTime":"%sT10:00:00","durationMinutes":60,"maxMembers":5}
                """.formatted(ponedjeljak)).andReturn().getResponse().getContentAsString(), "$.groupId");
        zahtjev(delete(PROGRAMI + "/" + grupa), trener.token(), null).andExpect(status().isNotFound());
    }

    // ------------------------------------------------------------ jedan termin programa

    @Test
    void jedanTerminSePomjeraIliOtkazujeAProgramOstaje() throws Exception {
        int id = joga(5);
        Korisnik clan = prihvacenClan(id, "Ana");
        List<Integer> termini = idTermina(id);
        String ruta = "/api/trainer/group-trainings/";
        String izmjena = "{\"name\":\"%s\",\"startTime\":\"%sT09:00:00\",\"durationMinutes\":45,\"maxMembers\":%d}";

        zahtjev(put(ruta + termini.get(0)), trener.token(), izmjena.formatted("Drugo", ponedjeljak, 5)).andExpect(status().isBadRequest());
        zahtjev(put(ruta + termini.get(0)), trener.token(), izmjena.formatted("Joga", ponedjeljak, 9)).andExpect(status().isBadRequest());
        zahtjev(put(ruta + termini.get(0)), trener.token(), izmjena.formatted("Joga", ponedjeljak, 5)).andExpect(status().isOk());
        assertEquals(ponedjeljak.atTime(9, 0), vremena(id).get(0));
        assertEquals(ponedjeljak.plusDays(7).atTime(7, 30), vremena(id).get(2));
        posljednjeObavjestenje(clan, 2, "Termin \"Joga\" zakazan za " + DATUM.format(ponedjeljak) + " u 07:30 je pomjeren na "
                + DATUM.format(ponedjeljak) + " u 09:00 (45 min).");

        zahtjev(delete(ruta + termini.get(1)), trener.token(), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Termin je otkazan."));
        posljednjeObavjestenje(clan, 3, "Termin \"Joga\" zakazan za " + DATUM.format(ponedjeljak.plusDays(2))
                + " u 18:00 je otkazan. Ostali termini programa ostaju.");
        assertEquals(5, naTerminima(id, clan));
        programi(clan.token()).andExpect(jsonPath("$[0].enrollmentStatus").value("ACCEPTED"));

        for (int i = 2; i < 6; i++) {
            zahtjev(delete(ruta + termini.get(i)), trener.token(), null).andExpect(status().isOk());
        }
        zahtjev(delete(ruta + termini.get(0)), trener.token(), null).andExpect(status().isConflict());   // posljednji
    }

    // ------------------------------------------------------------ ukidanje

    @Test
    void ukidanjeProgramaKojiNijePoceoBriseSve() throws Exception {
        int id = joga(5);
        Korisnik clan = prihvacenClan(id, "Ana");
        Korisnik ceka = noviClan("Ceka");
        posalji(id, ceka);

        zahtjev(delete(PROGRAMI + "/" + id), trener.token(), null).andExpect(status().isOk());

        posljednjeObavjestenje(clan, 2, "Program \"Joga\" je ukinut.");
        posljednjeObavjestenje(ceka, 1, "Program \"Joga\" je ukinut.");
        for (String tabela : List.of("termin", "raspored_programa", "prijava_na_program", "clan_u_grupi")) {
            assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM " + tabela + " WHERE grupa_idgrupa = ?", Integer.class, id), tabela);
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM grupa WHERE idgrupa = ?", Integer.class, id));
        zahtjev(delete(PROGRAMI + "/" + id), trener.token(), null).andExpect(status().isNotFound());
    }

    @Test
    void ukidanjeProgramaKojiTrajeCuvaIstoriju() throws Exception {
        int id = joga(5);
        Korisnik clan = prihvacenClan(id, "Ana");
        int odrzan = prviTerminUProslost(id);

        zahtjev(delete(PROGRAMI + "/" + id), trener.token(), null).andExpect(status().isOk());

        assertEquals(List.of(odrzan), idTermina(id));
        zahtjev(get("/api/users/training-history"), clan.token(), null)
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].trainingId").value(odrzan));
        programi(clan.token()).andExpect(jsonPath("$.length()").value(0));
        zahtjev(get("/api/trainer/groups"), trener.token(), null).andExpect(jsonPath("$[0].sessionId").value(odrzan));
        zahtjev(delete(PROGRAMI + "/" + id), trener.token(), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Program je zavrsen."));
        izmijeni(id, "Joga", 5, ponedjeljak.plusDays(20)).andExpect(status().isConflict());
        assertTrue(LocalDate.now().equals(jdbc.queryForObject("SELECT datumKraja FROM grupa WHERE idgrupa = ?", LocalDate.class, id)));
    }
}
