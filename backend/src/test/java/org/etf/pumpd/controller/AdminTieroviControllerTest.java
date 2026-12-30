package org.etf.pumpd.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Optional;

import org.etf.pumpd.config.SecurityConfig;
import org.etf.pumpd.dto.KreiranjeTieraOdgovor;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.TierZahtjev;
import org.etf.pumpd.enums.Uloga;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.security.JsonAccessDeniedHandler;
import org.etf.pumpd.security.JsonAuthenticationEntryPoint;
import org.etf.pumpd.security.JsonGreskaPisac;
import org.etf.pumpd.security.JwtPodaci;
import org.etf.pumpd.security.JwtService;
import org.etf.pumpd.service.KorisnikService;
import org.etf.pumpd.service.NevazeciTokenService;
import org.etf.pumpd.service.TierClanarineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Uređivanje cjenovnika članarina (/api/admin/membership-tiers) zajedno sa pravilima pristupa iz
 * SecurityConfig i validacijom tijela. Servis je mockovan; token "token-<ULOGA>" je korisnik te uloge.
 */
@WebMvcTest(AdminTieroviController.class)
@Import({SecurityConfig.class, JsonAuthenticationEntryPoint.class, JsonAccessDeniedHandler.class,
        JsonGreskaPisac.class})
class AdminTieroviControllerTest {

    private static final String RUTA = "/api/admin/membership-tiers";
    private static final String ISPRAVAN = "{\"name\":\"Gold\",\"price\":120,\"studentPrice\":90}";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TierClanarineService tierService;
    @MockitoBean
    private JwtService jwtService;
    @MockitoBean
    private KorisnikService korisnikService;
    @MockitoBean
    private NevazeciTokenService nevazeciTokenService;

    @BeforeEach
    void postaviTokene() {
        for (Uloga uloga : Uloga.values()) {
            int idNalog = uloga.ordinal() + 1;
            when(jwtService.procitaj("token-" + uloga.name()))
                    .thenReturn(Optional.of(new JwtPodaci(idNalog, "jti-" + uloga.name(), Instant.MAX)));
            when(korisnikService.odrediUlogu(idNalog)).thenReturn(Optional.of(uloga));
        }
        when(tierService.dodaj(any())).thenReturn(new KreiranjeTieraOdgovor(4, "Tier je dodat."));
        when(tierService.izmijeni(anyInt(), any())).thenReturn(new PorukaDto("Tier je izmijenjen."));
        when(tierService.obrisi(anyInt())).thenReturn(new PorukaDto("Tier je obrisan."));
    }

    private ResultActions posalji(MockHttpServletRequestBuilder zahtjev, Uloga uloga, String tijelo) throws Exception {
        if (uloga != null) {
            zahtjev.header(HttpHeaders.AUTHORIZATION, "Bearer token-" + uloga.name());
        }
        if (tijelo != null) {
            zahtjev.contentType(MediaType.APPLICATION_JSON).content(tijelo);
        }
        return mockMvc.perform(zahtjev);
    }

    // ------------------------------------------------------------ pristup

    @Test
    void bezTokenaVraca401() throws Exception {
        posalji(post(RUTA), null, ISPRAVAN).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @EnumSource(value = Uloga.class, names = {"MEMBER", "TRAINER", "WORKER"})
    void samoAdministratorMozeMijenjatiCjenovnik(Uloga uloga) throws Exception {
        posalji(post(RUTA), uloga, ISPRAVAN).andExpect(status().isForbidden());
        posalji(put(RUTA + "/2"), uloga, ISPRAVAN).andExpect(status().isForbidden());
        posalji(delete(RUTA + "/2"), uloga, null).andExpect(status().isForbidden());
        verify(tierService, never()).dodaj(any());
        verify(tierService, never()).obrisi(anyInt());
    }

    // ------------------------------------------------------------ odgovori

    @Test
    void dodavanjeVraca201() throws Exception {
        posalji(post(RUTA), Uloga.ADMIN, ISPRAVAN)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tierId").value(4))
                .andExpect(jsonPath("$.message").value("Tier je dodat."));
        verify(tierService).dodaj(new TierZahtjev("Gold", 120.0, 90.0));
    }

    @Test
    void izmjenaIBrisanjeVracaju200() throws Exception {
        posalji(put(RUTA + "/2"), Uloga.ADMIN, ISPRAVAN).andExpect(status().isOk());
        verify(tierService).izmijeni(eq(2), any());
        posalji(delete(RUTA + "/2"), Uloga.ADMIN, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Tier je obrisan."));
    }

    @Test
    void tierUUpotrebiVraca409() throws Exception {
        when(tierService.obrisi(2)).thenThrow(new KonfliktException("Tier koristi 3 clanarina, pa se ne moze obrisati."));

        posalji(delete(RUTA + "/2"), Uloga.ADMIN, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    // ------------------------------------------------------------ validacija (400)

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"price\":120,\"studentPrice\":90}",
            "{\"name\":\" \",\"price\":120,\"studentPrice\":90}",
            "{\"name\":\"Gold\",\"studentPrice\":90}",
            "{\"name\":\"Gold\",\"price\":120}",
            "{\"name\":\"Gold\",\"price\":-1,\"studentPrice\":0}",
            "{\"name\":\"Gold\",\"price\":120,\"studentPrice\":-5}",
            "{\"name\":\"Gold\",\"price\":200000,\"studentPrice\":90}",
            "{\"name\":\"Gold\",\"price\":\"mnogo\",\"studentPrice\":90}"
    })
    void neispravnoTijeloVraca400(String tijelo) throws Exception {
        posalji(post(RUTA), Uloga.ADMIN, tijelo)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
        posalji(put(RUTA + "/2"), Uloga.ADMIN, tijelo).andExpect(status().isBadRequest());
        verify(tierService, never()).dodaj(any());
        verify(tierService, never()).izmijeni(anyInt(), any());
    }

    @Test
    void predugNazivVraca400() throws Exception {
        posalji(post(RUTA), Uloga.ADMIN, "{\"name\":\"%s\",\"price\":1,\"studentPrice\":1}".formatted("x".repeat(46)))
                .andExpect(status().isBadRequest());
    }
}
