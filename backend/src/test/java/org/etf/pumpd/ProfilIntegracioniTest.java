package org.etf.pumpd;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.jayway.jsonpath.JsonPath;

/**
 * Integracioni test izmjene profila (2.2) nad pravom bazom: uspješna izmjena i čitanje (2.1),
 * za člana i trenera (V9: trener.datumRodjenja); radnik i administrator nemaju mjere.
 * Uz to, odgovori se provjeravaju prema openapi.yaml (OpenApiProvjera), pa je i 2.2 pokrivena.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(MySqlTestKonfiguracija.class)
@Testcontainers(disabledWithoutDocker = true)
class ProfilIntegracioniTest {

    @Autowired
    private MockMvc mockMvc;

    private String prijava(String email, String lozinka) throws Exception {
        String odgovor = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, lozinka)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(odgovor, "$.token");
    }

    @Test
    void clanMijenjaSvojProfil() throws Exception {
        String radnik = prijava("radnik@pumpd.local", "pumpd123");
        String email = "profil." + System.nanoTime() + "@mail.com";
        String novi = mockMvc.perform(post("/api/worker/members").header(HttpHeaders.AUTHORIZATION, "Bearer " + radnik)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Staro\",\"surname\":\"Ime\",\"email\":\"%s\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String token = prijava(email, JsonPath.read(novi, "$.temporaryPassword"));

        mockMvc.perform(put("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Novo\",\"surname\":\"Prezime\",\"birthYear\":1999,\"weight\":72.5,\"height\":178}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Profil je uspješno ažuriran."));

        mockMvc.perform(get("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Novo"))
                .andExpect(jsonPath("$.surname").value("Prezime"))
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.birthYear").value(1999))
                .andExpect(jsonPath("$.weight").value(72.5))
                .andExpect(jsonPath("$.height").value(178.0));
    }

    @Test
    void trenerMijenjaGodinuTezinuIVisinu() throws Exception {
        String admin = prijava("admin@pumpd.local", "pumpd123");
        String email = "trener.profil." + System.nanoTime() + "@mail.com";
        String novi = mockMvc.perform(post("/api/admin/trainers").header(HttpHeaders.AUTHORIZATION, "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Trener\",\"surname\":\"Profil\",\"email\":\"%s\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String token = prijava(email, JsonPath.read(novi, "$.temporaryPassword"));

        // novi trener još nema unesene mjere (kolona datumRodjenja iz V9 je prazna)
        mockMvc.perform(get("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("TRAINER"))
                .andExpect(jsonPath("$.birthYear").doesNotExist())
                .andExpect(jsonPath("$.weight").doesNotExist());

        mockMvc.perform(put("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Trener\",\"surname\":\"Profil\",\"birthYear\":1990,\"weight\":85.5,\"height\":182}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.birthYear").value(1990))
                .andExpect(jsonPath("$.weight").value(85.5))
                .andExpect(jsonPath("$.height").value(182.0));

        mockMvc.perform(put("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Trener\",\"surname\":\"Profil\",\"birthYear\":1990,\"weight\":-1,\"height\":182}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void radnikNemaGodinuTezinuIVisinu() throws Exception {
        String radnik = prijava("radnik@pumpd.local", "pumpd123");

        mockMvc.perform(get("/api/users/my-profile").header(HttpHeaders.AUTHORIZATION, "Bearer " + radnik))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("WORKER"))
                .andExpect(jsonPath("$.birthYear").doesNotExist())
                .andExpect(jsonPath("$.weight").doesNotExist())
                .andExpect(jsonPath("$.height").doesNotExist());
    }
}
