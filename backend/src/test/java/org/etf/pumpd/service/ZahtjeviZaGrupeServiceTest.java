package org.etf.pumpd.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.etf.pumpd.dto.ZahtjevZaGrupniTreningDto;
import org.etf.pumpd.entity.Clan;
import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.Nalog;
import org.etf.pumpd.entity.PrijavaNaProgram;
import org.etf.pumpd.entity.Termin;
import org.etf.pumpd.entity.Trener;
import org.etf.pumpd.enums.OdlukaOZahtjevu;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.ClanNaTerminuRepository;
import org.etf.pumpd.repository.ClanUGrupiRepository;
import org.etf.pumpd.repository.GrupaRepository;
import org.etf.pumpd.repository.PrijavaNaProgramRepository;
import org.etf.pumpd.repository.TerminRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.dao.DataIntegrityViolationException;

/** Jedinični test 10.12 i 10.13 (ZahtjeviZaGrupeService) sa lažnim repozitorijumima. */
class ZahtjeviZaGrupeServiceTest {

    private static final ZoneId ZONA = ZoneId.of("Europe/Sarajevo");
    private static final LocalDateTime SADA = LocalDateTime.of(2026, 11, 27, 10, 0);
    private static final int ID_TRENERA = 5;
    private static final int ID_CLANA = 40;
    private static final int ID_ZAHTJEVA = 900;
    private static final int ID_GRUPE = 11;

    private PrijavaNaProgramRepository prijavaRepository;
    private ClanNaTerminuRepository clanNaTerminuRepository;
    private TerminRepository terminRepository;
    private ClanUGrupiRepository clanUGrupiRepository;
    private GrupaRepository grupaRepository;
    private ObavjestenjeService obavjestenjeService;
    private ZahtjeviZaGrupeService servis;

    @BeforeEach
    void pripremi() {
        prijavaRepository = mock(PrijavaNaProgramRepository.class);
        clanNaTerminuRepository = mock(ClanNaTerminuRepository.class);
        terminRepository = mock(TerminRepository.class);
        clanUGrupiRepository = mock(ClanUGrupiRepository.class);
        grupaRepository = mock(GrupaRepository.class);
        obavjestenjeService = mock(ObavjestenjeService.class);
        servis = new ZahtjeviZaGrupeService(prijavaRepository, clanNaTerminuRepository, terminRepository,
                clanUGrupiRepository, grupaRepository,
                obavjestenjeService, Clock.fixed(SADA.atZone(ZONA).toInstant(), ZONA));
    }

    private static Grupa grupa(int id, int kapacitet) {
        Grupa grupa = mock(Grupa.class);
        when(grupa.getId()).thenReturn(id);
        when(grupa.getNaziv()).thenReturn("Joga");
        when(grupa.getMaxClanova()).thenReturn(kapacitet);
        Trener trener = mock(Trener.class);
        when(trener.getId()).thenReturn(ID_TRENERA);
        when(grupa.getTrener()).thenReturn(trener);
        return grupa;
    }

    private static Termin termin(int id, LocalDateTime pocetak) {
        Termin termin = mock(Termin.class);
        when(termin.getId()).thenReturn(id);
        when(termin.getVrijeme()).thenReturn(pocetak);
        return termin;
    }

    /** Zahtjev člana ID_CLANA za grupu trenera ID_TRENERA. */
    private static PrijavaNaProgram zahtjev(int idZahtjeva, Grupa grupa) {
        Nalog nalog = mock(Nalog.class);
        when(nalog.getId()).thenReturn(ID_CLANA);
        when(nalog.getIme()).thenReturn("Mila");
        when(nalog.getPrezime()).thenReturn("Milic");
        when(nalog.isAktivan()).thenReturn(true);
        Clan clan = mock(Clan.class);
        when(clan.getNalog()).thenReturn(nalog);
        PrijavaNaProgram zahtjev = mock(PrijavaNaProgram.class);
        when(zahtjev.getId()).thenReturn(idZahtjeva);
        when(zahtjev.getGrupa()).thenReturn(grupa);
        when(zahtjev.getClan()).thenReturn(clan);
        when(zahtjev.getDatumZahtjeva()).thenReturn(LocalDate.of(2026, 11, 25));
        return zahtjev;
    }

    /** Zahtjev ID_ZAHTJEVA na čekanju, sljedeći termin je sutra, u grupi sa kapacitetom i trenutnim brojem članova. */
    private PrijavaNaProgram zahtjevNaCekanju(int kapacitet, long clanova) {
        Grupa grupa = grupa(ID_GRUPE, kapacitet);
        PrijavaNaProgram zahtjev = zahtjev(ID_ZAHTJEVA, grupa);
        Termin sutra = termin(1, SADA.plusDays(1));
        when(prijavaRepository.findById(ID_ZAHTJEVA)).thenReturn(Optional.of(zahtjev));
        when(grupaRepository.zakljucaj(ID_GRUPE)).thenReturn(Optional.of(grupa));
        when(terminRepository.sljedeciTermin(ID_GRUPE, SADA)).thenReturn(Optional.of(sutra));
        when(prijavaRepository.statusZahtjeva(ID_ZAHTJEVA)).thenReturn(Optional.of(StatusPrijave.NA_CEKANJU));
        when(clanUGrupiRepository.brojClanova(ID_GRUPE)).thenReturn(clanova);
        return zahtjev;
    }

    // ------------------------------------------------------------ 10.12

    @Test
    void jedanRedPoProgramuSaSljedecimTerminomIBrojemClanova() {
        // upit vraća po datumu zahtjeva, a servis prvo stavlja najbliži termin; grupa 13 nema budućih termina
        List<PrijavaNaProgram> nadjeni = List.of(zahtjev(902, grupa(12, 8)), zahtjev(901, grupa(11, 10)),
                zahtjev(903, grupa(13, 5)));
        Map<Integer, Termin> sljedeci = Map.of(11, termin(1, SADA.plusDays(1)), 12, termin(2, SADA.plusDays(2)));
        when(prijavaRepository.zahtjeviZaTrenera(ID_TRENERA, StatusPrijave.NA_CEKANJU, null)).thenReturn(nadjeni);
        when(terminRepository.sljedeciTermini(List.of(12, 11, 13), SADA)).thenReturn(sljedeci);
        when(clanUGrupiRepository.brojClanovaMapa(List.of(12, 11, 13))).thenReturn(Map.of(11, 3L));

        List<ZahtjevZaGrupniTreningDto> zahtjevi = servis.zahtjevi(ID_TRENERA, null);

        assertEquals(2, zahtjevi.size());
        assertEquals(new ZahtjevZaGrupniTreningDto(901, ID_CLANA, "Mila Milic", 1, "Joga", SADA.plusDays(1), 3, 10, false,
                LocalDate.of(2026, 11, 25)), zahtjevi.get(0));
        assertEquals(0, zahtjevi.get(1).enrolledCount());
        assertEquals(8, zahtjevi.get(1).maxMembers());
    }

    @Test
    void filterPoTerminuIPraznaLista() {
        when(prijavaRepository.zahtjeviZaTrenera(ID_TRENERA, StatusPrijave.NA_CEKANJU, 7)).thenReturn(List.of());

        assertEquals(List.of(), servis.zahtjevi(ID_TRENERA, 7));
        verifyNoInteractions(clanUGrupiRepository);
    }

    // ------------------------------------------------------------ 10.13

    @Test
    void prihvatanjeUpisujeUGrupuIObavjestavaClana() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 9);   // posljednje mjesto

        assertEquals("Zahtjev je prihvacen.", servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED).message());

        verify(clanUGrupiRepository).saveAndFlush(any());
        verify(zahtjev).postaviStatus(StatusPrijave.PRIJAVLJEN);
        verify(clanNaTerminuRepository).upisiNaBuduce(ID_GRUPE, ID_CLANA, SADA);
        verify(obavjestenjeService).posalji(ID_CLANA, ID_TRENERA,
                "Trener je prihvatio vas zahtjev za prijavu na termin \"Joga\" (28.11.2026. u 10:00).");
    }

    @Test
    void odbijanjeMijenjaStatusBezUpisaUGrupu() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 10);   // ni pun termin ne smeta odbijanju

        assertEquals("Zahtjev je odbijen.", servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.REJECTED).message());

        verify(zahtjev).postaviStatus(StatusPrijave.ODBIJEN);
        verifyNoInteractions(clanNaTerminuRepository);
        verify(clanUGrupiRepository, never()).saveAndFlush(any());
        verify(obavjestenjeService).posalji(ID_CLANA, ID_TRENERA,
                "Trener je odbio vas zahtjev za prijavu na termin \"Joga\" (28.11.2026. u 10:00).");
    }

    @Test
    void punaGrupaJe409() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 10);

        KonfliktException e = assertThrows(KonfliktException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED));
        assertEquals("Grupa je popunjena.", e.getMessage());
        verify(zahtjev, never()).postaviStatus(any());
        verify(obavjestenjeService, never()).posalji(anyInt(), anyInt(), anyString());
    }

    @Test
    void triggerUBaziJe409() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 3);
        when(clanUGrupiRepository.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("Grupa je puna"));

        KonfliktException e = assertThrows(KonfliktException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED));
        assertEquals("Grupa je popunjena.", e.getMessage());
        verify(zahtjev, never()).postaviStatus(any());
    }

    @ParameterizedTest
    @EnumSource(value = StatusPrijave.class, names = "NA_CEKANJU", mode = EnumSource.Mode.EXCLUDE)
    void obradjenZahtjevJe409(StatusPrijave status) {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 0);
        when(prijavaRepository.statusZahtjeva(ID_ZAHTJEVA)).thenReturn(Optional.of(status));

        for (OdlukaOZahtjevu odluka : OdlukaOZahtjevu.values()) {
            KonfliktException e = assertThrows(KonfliktException.class, () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, odluka));
            assertEquals("Zahtjev je vec obradjen.", e.getMessage());
        }
        verify(zahtjev, never()).postaviStatus(any());
    }

    @Test
    void zahtjevPovucenUMedjuvremenuJe404() {
        zahtjevNaCekanju(10, 0);
        when(prijavaRepository.statusZahtjeva(ID_ZAHTJEVA)).thenReturn(Optional.empty());

        assertThrows(ResursNijePronadjenException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED));
    }

    @Test
    void nepostojeciTudjIliZahtjevObrisanogClanaJe404() {
        when(prijavaRepository.findById(ID_ZAHTJEVA)).thenReturn(Optional.empty());
        ResursNijePronadjenException e = assertThrows(ResursNijePronadjenException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED));
        assertEquals("Zahtjev ne postoji.", e.getMessage());

        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 0);
        assertThrows(ResursNijePronadjenException.class,
                () -> servis.obradi(ID_TRENERA + 1, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED));

        when(zahtjev.getClan().getNalog().isAktivan()).thenReturn(false);
        assertThrows(ResursNijePronadjenException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.REJECTED));
        verify(grupaRepository, never()).zakljucaj(anyInt());
    }

    @Test
    void bezBuducihTerminaJe409() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 0);
        when(terminRepository.sljedeciTermin(ID_GRUPE, SADA)).thenReturn(Optional.empty());

        KonfliktException e = assertThrows(KonfliktException.class,
                () -> servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.REJECTED));
        assertEquals("Termin je vec poceo.", e.getMessage());
        verify(zahtjev, never()).postaviStatus(any());
    }

    @Test
    void obavjestenjeZaProgramNavodiSamoNaziv() {
        PrijavaNaProgram zahtjev = zahtjevNaCekanju(10, 0);
        when(zahtjev.getGrupa().jeProgram()).thenReturn(true);

        servis.obradi(ID_TRENERA, ID_ZAHTJEVA, OdlukaOZahtjevu.ACCEPTED);

        verify(obavjestenjeService).posalji(ID_CLANA, ID_TRENERA,
                "Trener je prihvatio vas zahtjev za prijavu na program \"Joga\".");
    }
}
