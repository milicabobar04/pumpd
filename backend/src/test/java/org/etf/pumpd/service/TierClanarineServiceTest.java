package org.etf.pumpd.service;

import static org.etf.pumpd.service.TestPomocni.assertStatus;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.etf.pumpd.dto.TierZahtjev;
import org.etf.pumpd.entity.TierClanarine;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.TierClanarineRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Admin uređuje cjenovnik članarina (tierove). */
class TierClanarineServiceTest {

    private TierClanarineRepository tierRepository;
    private TierClanarineService servis;

    @BeforeEach
    void postavi() {
        tierRepository = mock(TierClanarineRepository.class);
        servis = new TierClanarineService(tierRepository);
        when(tierRepository.save(any(TierClanarine.class)))
                .thenAnswer(t -> {
                    TierClanarine novi = t.getArgument(0);
                    return new TierClanarine(9, novi.getNaziv(), novi.getCijena(), novi.getCijenaStudentska());
                });
    }

    private TierClanarine postojeci() {
        TierClanarine tier = new TierClanarine(2, "Plus", 70.0, 55.0);
        when(tierRepository.findById(2)).thenReturn(Optional.of(tier));
        return tier;
    }

    @Test
    void dodajeTierSaOcistenimNazivom() {
        var odgovor = servis.dodaj(new TierZahtjev("  Gold ", 120.0, 90.0));

        assertEquals(9, odgovor.tierId());
        ArgumentCaptor<TierClanarine> sacuvan = ArgumentCaptor.forClass(TierClanarine.class);
        verify(tierRepository).save(sacuvan.capture());
        assertEquals("Gold", sacuvan.getValue().getNaziv());
        assertEquals(120.0, sacuvan.getValue().getCijena());
        assertEquals(90.0, sacuvan.getValue().getCijenaStudentska());
    }

    @Test
    void studentskaVecaOdKlasicneDaje400() {
        assertStatus(400, () -> servis.dodaj(new TierZahtjev("Gold", 50.0, 60.0)));
        verify(tierRepository, never()).save(any());
    }

    @Test
    void istaCijenaZaStudenteJeDozvoljena() {
        servis.dodaj(new TierZahtjev("Jedinstvena", 50.0, 50.0));
        verify(tierRepository).save(any(TierClanarine.class));
    }

    @Test
    void zauzetNazivDaje409() {
        when(tierRepository.nazivZauzet("Plus", null)).thenReturn(true);

        assertThrows(KonfliktException.class, () -> servis.dodaj(new TierZahtjev("Plus", 70.0, 55.0)));
        verify(tierRepository, never()).save(any());
    }

    @Test
    void izmjenaMijenjaNazivICijene() {
        TierClanarine tier = postojeci();

        servis.izmijeni(2, new TierZahtjev("Plus+", 75.0, 60.0));

        assertEquals("Plus+", tier.getNaziv());
        assertEquals(75.0, tier.getCijena());
        assertEquals(60.0, tier.getCijenaStudentska());
        // provjera naziva ne broji sam tier koji se mijenja
        verify(tierRepository).nazivZauzet("Plus+", 2);
    }

    @Test
    void izmjenaNaZauzetNazivDaje409INistaNeMijenja() {
        TierClanarine tier = postojeci();
        when(tierRepository.nazivZauzet("Standard", 2)).thenReturn(true);

        assertThrows(KonfliktException.class, () -> servis.izmijeni(2, new TierZahtjev("Standard", 50.0, 40.0)));
        assertEquals("Plus", tier.getNaziv());
        assertEquals(70.0, tier.getCijena());
    }

    @Test
    void nepostojeciTierDaje404() {
        when(tierRepository.findById(99)).thenReturn(Optional.empty());

        assertThrows(ResursNijePronadjenException.class, () -> servis.izmijeni(99, new TierZahtjev("X", 1.0, 1.0)));
        assertThrows(ResursNijePronadjenException.class, () -> servis.obrisi(99));
    }

    @Test
    void tierKojiKoristeClanarineSeNeBrise() {
        TierClanarine tier = postojeci();
        when(tierRepository.brojClanarina(2)).thenReturn(3L);

        KonfliktException greska = assertThrows(KonfliktException.class, () -> servis.obrisi(2));

        assertEquals("Tier koristi 3 clanarina, pa se ne moze obrisati. Cijene mu se mogu promijeniti.",
                greska.getMessage());
        verify(tierRepository, never()).delete(tier);
    }

    @Test
    void neiskoristenTierSeBrise() {
        TierClanarine tier = postojeci();
        when(tierRepository.brojClanarina(2)).thenReturn(0L);

        servis.obrisi(2);

        verify(tierRepository).delete(tier);
    }
}
