package org.etf.pumpd;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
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
 * "Moji termini i programi" (mine=true na 9.1 i /programs) i istorija treninga sa vremenom,
 * trajanjem i trenerom (2.4, za kalendar), nad pravom MySQL bazom. Test pravi svog trenera i
 * svoje članove, pa ne mijenja seed podatke na koje računaju drugi testovi.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(MySqlTestKonfiguracija.class)
@Testcontainers(disabledWithoutDocker = true)
class MojiTerminiIstorijaIntegracioniTest {

    private static final String SEED_LOZINKA = "pumpd123";
    private static final AtomicInteger BROJAC = new AtomicInteger();
    /** Ponedjeljak 07:30 (45 min) i srijeda 18:00 (60 min). */
    private static final String PON_SRI = """
            [{"dayOfWeek":"MONDAY","startTime":"07:30","durationMinutes":45},
             {"dayOfWeek":"WEDNESDAY","startTime":"18:00","durationMinutes":60}]""";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JdbcTemplate jdbc;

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
                "{\"name\":\"Kalendarski\",\"surname\":\"Trener\",\"email\":\"%s\"}".formatted(email))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Korisnik(JsonPath.read(odgovor, "$.trainerId"), prijava(email, JsonPath.read(odgovor, "$.temporaryPassword")));
    }

    private Korisnik noviClan() throws Exception {
        String email = email("clan");
        String odgovor = zahtjev(post("/api/worker/members"), radnik,
                "{\"name\":\"Moj\",\"surname\":\"Raspored\",\"email\":\"%s\"}".formatted(email))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new Korisnik(JsonPath.read(odgovor, "$.memberId"), prijava(email, JsonPath.read(odgovor, "$.temporaryPassword")));
    }

    /** Program ponedjeljkom i srijedom, tri sedmice (6 termina). */
    private int program() throws Exception {
        return JsonPath.read(zahtjev(post("/api/trainer/programs"), trener.token(),
                "{\"name\":\"Program %d\",\"maxMembers\":10,\"startDate\":\"%s\",\"endDate\":\"%s\",\"schedule\":%s}"
                        .formatted(BROJAC.incrementAndGet(), ponedjeljak, ponedjeljak.plusDays(20), PON_SRI))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.programId");
    }

    /** Jednokratni termin trenera u utorak (ne preklapa se sa programom). */
    private int jednokratni() throws Exception {
        return JsonPath.read(zahtjev(post("/api/trainer/group-trainings"), trener.token(),
                "{\"name\":\"Jednokratni %d\",\"startTime\":\"%s\",\"durationMinutes\":60,\"maxMembers\":8}"
                        .formatted(BROJAC.incrementAndGet(), ponedjeljak.plusDays(1).atTime(10, 0)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.sessionId");
    }

    private List<Integer> idTermina(int idPrograma) {
        return jdbc.queryForList("SELECT idtermin FROM termin WHERE grupa_idgrupa = ? ORDER BY Vrijeme",
                Integer.class, idPrograma);
    }

    private int posalji(int idPrograma, Korisnik clan) throws Exception {
        return JsonPath.read(zahtjev(post("/api/group-trainings/" + idTermina(idPrograma).get(0) + "/enrollment"),
                clan.token(), null).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.requestId");
    }

    private void prihvati(int idZahtjeva) throws Exception {
        zahtjev(patch("/api/trainer/group-requests/" + idZahtjeva), trener.token(), "{\"status\":\"ACCEPTED\"}")
                .andExpect(status().isOk());
    }

    // ------------------------------------------------------------ mine=true

    @Test
    void mojiTerminiIProgramiSuSamoOniNaKojeJeClanPrijavljenIliCeka() throws Exception {
        int idPrograma = program();
        int idJednokratnog = jednokratni();
        Korisnik prihvacen = noviClan();
        Korisnik ceka = noviClan();
        Korisnik bezPrijave = noviClan();
        prihvati(posalji(idPrograma, prihvacen));
        posalji(idPrograma, ceka);
        String terminiTrenera = "/api/group-trainings?trainerId=" + trener.id();

        // bez filtera: i program i jednokratni termin
        zahtjev(get(terminiTrenera), prihvacen.token(), null)
                .andExpect(jsonPath("$.length()").value(7))
                .andExpect(jsonPath("$[*].sessionId", hasItem(idJednokratnog)));

        // mine=true: samo termini programa, sa statusom prijave
        zahtjev(get(terminiTrenera + "&mine=true"), prihvacen.token(), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6))
                .andExpect(jsonPath("$[*].groupId", everyItem(is(idPrograma))))
                .andExpect(jsonPath("$[*].enrollmentStatus", everyItem(is("ACCEPTED"))))
                .andExpect(jsonPath("$[*].sessionId", not(hasItem(idJednokratnog))));
        zahtjev(get(terminiTrenera + "&mine=true"), ceka.token(), null)
                .andExpect(jsonPath("$.length()").value(6))
                .andExpect(jsonPath("$[*].enrollmentStatus", everyItem(is("PENDING"))));
        zahtjev(get("/api/group-trainings?mine=true"), bezPrijave.token(), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // programi: mine=true samo za prihvaćenog i onog koji čeka
        zahtjev(get("/api/programs?mine=true"), prihvacen.token(), null)
                .andExpect(jsonPath("$[*].programId", hasItem(idPrograma)));
        zahtjev(get("/api/programs?mine=true"), ceka.token(), null)
                .andExpect(jsonPath("$[*].programId", hasItem(idPrograma)));
        zahtjev(get("/api/programs?mine=true"), bezPrijave.token(), null)
                .andExpect(jsonPath("$.length()").value(0));
        zahtjev(get("/api/programs"), bezPrijave.token(), null)
                .andExpect(jsonPath("$[*].programId", hasItem(idPrograma)));
    }

    @Test
    void minePostojiSamoZaClana() throws Exception {
        zahtjev(get("/api/group-trainings?mine=true"), radnik, null).andExpect(status().isBadRequest());
        zahtjev(get("/api/programs?mine=true"), radnik, null).andExpect(status().isBadRequest());
        zahtjev(get("/api/programs?mine=true"), trener.token(), null).andExpect(status().isBadRequest());
        zahtjev(get("/api/group-trainings?mine=false"), radnik, null).andExpect(status().isOk());
    }

    // ------------------------------------------------------------ istorija za kalendar

    @Test
    void istorijaImaVrijemeTrajanjeITrenera() throws Exception {
        int idPrograma = program();
        Korisnik clan = noviClan();
        prihvati(posalji(idPrograma, clan));

        // prvi termin programa (ponedjeljak 07:30, 45 min) pomjera se sedmicu unazad: završen trening
        int prvi = idTermina(idPrograma).get(0);
        LocalDateTime pocetak = LocalDate.now().minusDays(7).atTime(7, 30);
        jdbc.update("UPDATE termin SET Vrijeme = ? WHERE idtermin = ?", pocetak, prvi);
        // samostalni trening juče od 17:00 do 18:25 (85 minuta)
        LocalDateTime ulazak = LocalDate.now().minusDays(1).atTime(17, 0);
        jdbc.update("INSERT INTO dolazak (clan_nalog_idnalog, vrijemeUlaska, vrijemeIzlaska) VALUES (?, ?, ?)",
                clan.id(), ulazak, ulazak.plusMinutes(85));

        String odgovor = zahtjev(get("/api/users/training-history"), clan.token(), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                // samostalni (juče) je noviji od grupnog (prije sedmicu)
                .andExpect(jsonPath("$[0].type").value("SOLO"))
                .andExpect(jsonPath("$[0].startTime").value(ulazak + ":00"))
                .andExpect(jsonPath("$[0].durationMinutes").value(85))
                .andExpect(jsonPath("$[0].trainerName").doesNotExist())
                .andExpect(jsonPath("$[1].type").value("GROUP"))
                .andExpect(jsonPath("$[1].trainingId").value(prvi))
                .andExpect(jsonPath("$[1].startTime").value(pocetak + ":00"))
                .andExpect(jsonPath("$[1].durationMinutes").value(45))
                .andExpect(jsonPath("$[1].trainerName").value("Kalendarski Trener"))
                .andReturn().getResponse().getContentAsString();
        assertEquals(pocetak.toLocalDate().toString(), JsonPath.read(odgovor, "$[1].date"));
    }
}
