package org.etf.pumpd;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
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
 * Admin uređuje cjenovnik (/api/admin/membership-tiers) nad pravom MySQL bazom.
 * Testovi prave i mijenjaju samo svoje tierove (jedinstven naziv), a seed tierove (Standard, Plus,
 * Premium) ne diraju, jer na njihove cijene računaju drugi testovi.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(MySqlTestKonfiguracija.class)
@Testcontainers(disabledWithoutDocker = true)
class TieroviAdminIntegracioniTest {

    private static final String SEED_LOZINKA = "pumpd123";
    private static final String TIEROVI = "/api/admin/membership-tiers";
    private static final AtomicInteger BROJAC = new AtomicInteger();
    private static final String PREFIKS = "Test tier ";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private JdbcTemplate jdbc;

    private String admin;
    private String radnik;
    private String naziv;

    @BeforeEach
    void pripremi() throws Exception {
        admin = prijava("admin@pumpd.local");
        radnik = prijava("radnik@pumpd.local");
        naziv = PREFIKS + System.nanoTime() % 100_000 + "-" + BROJAC.incrementAndGet();
    }

    /**
     * Baza je zajednička za sve integracione testove, a ClanarinaIntegracioniTest očekuje da cjenovnik
     * ima tačno seed tierove. Zato se probni tierovi brišu poslije svakog testa, i onaj koji koristi
     * članarina (preko API-ja se ne može obrisati, pa se prvo odvezuje od članarine).
     */
    @AfterEach
    void obrisiProbneTierove() {
        jdbc.update("UPDATE clanarina SET tier_clanarine_idtier = NULL WHERE tier_clanarine_idtier IN "
                + "(SELECT idtier FROM tier_clanarine WHERE naziv LIKE ?)", PREFIKS + "%");
        jdbc.update("DELETE FROM tier_clanarine WHERE naziv LIKE ?", PREFIKS + "%");
    }

    private String prijava(String email) throws Exception {
        return JsonPath.read(mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, SEED_LOZINKA)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.token");
    }

    private ResultActions zahtjev(MockHttpServletRequestBuilder builder, String token, String tijelo) throws Exception {
        builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        if (tijelo != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(tijelo);
        }
        return mockMvc.perform(builder);
    }

    private static String tijelo(String naziv, double cijena, double studentska) {
        return "{\"name\":\"%s\",\"price\":%s,\"studentPrice\":%s}".formatted(naziv, cijena, studentska);
    }

    private int dodaj(String naziv, double cijena, double studentska) throws Exception {
        return JsonPath.read(zahtjev(post(TIEROVI), admin, tijelo(naziv, cijena, studentska))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.tierId");
    }

    private int noviClan() throws Exception {
        String email = "tier." + System.nanoTime() + "." + BROJAC.incrementAndGet() + "@mail.com";
        return JsonPath.read(zahtjev(post("/api/worker/members"), radnik,
                        "{\"name\":\"Tier\",\"surname\":\"Test\",\"email\":\"%s\"}".formatted(email))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "$.memberId");
    }

    @Test
    void adminDodajeMijenjaIBriseTier() throws Exception {
        int idTiera = dodaj(naziv, 60, 45);
        zahtjev(get("/api/membership-tiers"), radnik, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].tierId", hasItem(idTiera)));

        // isti naziv, druga velika i mala slova → 409; studentska veća od klasične → 400
        zahtjev(post(TIEROVI), admin, tijelo(naziv.toUpperCase(), 60, 45)).andExpect(status().isConflict());
        zahtjev(post(TIEROVI), admin, tijelo(naziv + " x", 40, 45)).andExpect(status().isBadRequest());
        // izmjena na naziv drugog (seed) tiera → 409
        zahtjev(put(TIEROVI + "/" + idTiera), admin, tijelo("Standard", 60, 45)).andExpect(status().isConflict());

        zahtjev(put(TIEROVI + "/" + idTiera), admin, tijelo(naziv + " novi", 65, 50)).andExpect(status().isOk());
        zahtjev(get("/api/membership-tiers"), radnik, null)
                .andExpect(jsonPath("$[?(@.tierId == %d)].name".formatted(idTiera)).value(hasItem(naziv + " novi")))
                .andExpect(jsonPath("$[?(@.tierId == %d)].price".formatted(idTiera)).value(hasItem(65.0)));

        zahtjev(delete(TIEROVI + "/" + idTiera), admin, null).andExpect(status().isOk());
        zahtjev(get("/api/membership-tiers"), radnik, null)
                .andExpect(jsonPath("$[*].tierId", not(hasItem(idTiera))));
        zahtjev(delete(TIEROVI + "/" + idTiera), admin, null).andExpect(status().isNotFound());
    }

    @Test
    void promjenaCijeneNeMijenjaUplacenuClanarinuITierUUpotrebiSeNeBrise() throws Exception {
        int idTiera = dodaj(naziv, 60, 45);
        int idClana = noviClan();
        String clanarina = "/api/worker/members/" + idClana + "/membership";
        zahtjev(put(clanarina), radnik, """
                {"paymentDate":"%s","validUntil":"%s","tierId":%d,"isStudent":true}
                """.formatted(LocalDate.now(), LocalDate.now().plusMonths(1), idTiera)).andExpect(status().isOk());
        zahtjev(get(clanarina), radnik, null).andExpect(jsonPath("$.price").value(45.0));

        // nova cijena važi za sljedeće uplate, a već uplaćena članarina ostaje 45
        zahtjev(put(TIEROVI + "/" + idTiera), admin, tijelo(naziv, 80, 60)).andExpect(status().isOk());
        zahtjev(get(clanarina), radnik, null)
                .andExpect(jsonPath("$.price").value(45.0))
                .andExpect(jsonPath("$.tierId").value(idTiera));

        zahtjev(delete(TIEROVI + "/" + idTiera), admin, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Tier koristi 1 clanarina, pa se ne moze obrisati. "
                        + "Cijene mu se mogu promijeniti."));
    }

    @Test
    void samoAdminMozeMijenjatiCjenovnik() throws Exception {
        zahtjev(post(TIEROVI), radnik, tijelo(naziv, 60, 45)).andExpect(status().isForbidden());
        zahtjev(put(TIEROVI + "/1"), prijava("clan1@pumpd.local"), tijelo(naziv, 60, 45)).andExpect(status().isForbidden());
        zahtjev(put(TIEROVI + "/999999"), admin, tijelo(naziv, 60, 45)).andExpect(status().isNotFound());
    }
}
