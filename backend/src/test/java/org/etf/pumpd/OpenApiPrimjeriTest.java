package org.etf.pumpd;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.parser.OpenAPIV3Parser;
import io.swagger.v3.parser.core.models.ParseOptions;

/**
 * Mock server (Prism, npm run mock) bez primjera izmisli vrijednost "string". Za polje sa pravilom
 * (pattern) to nije ispravna vrijednost, pa Prism sa --errors umjesto podataka vrati 500 i ekran na
 * mocku ne radi (npr. vrijeme obavještenja, 6.1). Zato svako takvo polje u odgovorima mora imati
 * primjer koji zadovoljava svoje pravilo.
 */
class OpenApiPrimjeriTest {

    private static OpenAPI specifikacija() {
        ParseOptions opcije = new ParseOptions();
        opcije.setResolve(true);
        opcije.setResolveFully(true);
        return new OpenAPIV3Parser().read(Path.of("docs/openapi.yaml").toAbsolutePath().toUri().toString(), null, opcije);
    }

    private static void provjeri(String gdje, Schema<?> sema, List<String> greske, Set<Schema<?>> obradjene) {
        if (sema == null || !obradjene.add(sema)) {
            return;
        }
        if (sema.getPattern() != null) {
            Object primjer = sema.getExample();
            if (primjer == null) {
                greske.add(gdje + ": polje sa pattern nema example");
            } else if (!Pattern.compile(sema.getPattern()).matcher(primjer.toString()).find()) {
                greske.add(gdje + ": example '" + primjer + "' ne odgovara pattern " + sema.getPattern());
            }
        }
        if (sema.getProperties() != null) {
            for (Map.Entry<String, Schema> polje : sema.getProperties().entrySet()) {
                provjeri(gdje + "." + polje.getKey(), polje.getValue(), greske, obradjene);
            }
        }
        provjeri(gdje + "[]", sema.getItems(), greske, obradjene);
    }

    @Test
    void svakoPoljeSaPravilomUOdgovoruImaIspravanPrimjer() {
        OpenAPI api = specifikacija();
        List<String> greske = new ArrayList<>();
        int odgovora = 0;
        for (var putanja : api.getPaths().entrySet()) {
            for (Map.Entry<io.swagger.v3.oas.models.PathItem.HttpMethod, Operation> operacija
                    : putanja.getValue().readOperationsMap().entrySet()) {
                for (var odgovor : operacija.getValue().getResponses().entrySet()) {
                    if (odgovor.getValue().getContent() == null) {
                        continue;
                    }
                    odgovora++;
                    String gdje = operacija.getKey() + " " + putanja.getKey() + " " + odgovor.getKey();
                    // svaki odgovor posebno: ista šema se može pojaviti na više mjesta
                    Set<Schema<?>> obradjene = Collections.newSetFromMap(new IdentityHashMap<>());
                    odgovor.getValue().getContent().values()
                            .forEach(tip -> provjeri(gdje, tip.getSchema(), greske, obradjene));
                }
            }
        }
        assertTrue(odgovora > 100, "pronađeno samo " + odgovora + " odgovora");
        assertEquals(List.of(), greske, String.join("\n", greske));
    }
}
