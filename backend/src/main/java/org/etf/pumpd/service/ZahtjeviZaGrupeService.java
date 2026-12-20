package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.ZahtjevZaGrupniTreningDto;
import org.etf.pumpd.entity.ClanUGrupi;
import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.Nalog;
import org.etf.pumpd.entity.PrijavaNaProgram;
import org.etf.pumpd.entity.Termin;
import org.etf.pumpd.enums.OdlukaOZahtjevu;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.ClanNaTerminuRepository;
import org.etf.pumpd.repository.ClanUGrupiRepository;
import org.etf.pumpd.repository.GrupaRepository;
import org.etf.pumpd.repository.PrijavaNaProgramRepository;
import org.etf.pumpd.repository.TerminRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

/** Trenerova obrada zahtjeva za grupne treninge (10.12, 10.13). */
@Service
public class ZahtjeviZaGrupeService {

	static final String ZAHTJEV_NE_POSTOJI = "Zahtjev ne postoji.";
	static final String VEC_OBRADJEN = "Zahtjev je vec obradjen.";
	static final String GRUPA_POPUNJENA = "Grupa je popunjena.";

	private final PrijavaNaProgramRepository prijavaRepository;
	private final ClanNaTerminuRepository clanNaTerminuRepository;
	private final TerminRepository terminRepository;
	private final ClanUGrupiRepository clanUGrupiRepository;
	private final GrupaRepository grupaRepository;
	private final ObavjestenjeService obavjestenjeService;
	private final Clock clock;

	public ZahtjeviZaGrupeService(PrijavaNaProgramRepository prijavaRepository,
			ClanNaTerminuRepository clanNaTerminuRepository, TerminRepository terminRepository,
			ClanUGrupiRepository clanUGrupiRepository,
			GrupaRepository grupaRepository, ObavjestenjeService obavjestenjeService, Clock clock) {
		this.prijavaRepository = prijavaRepository;
		this.clanNaTerminuRepository = clanNaTerminuRepository;
		this.terminRepository = terminRepository;
		this.clanUGrupiRepository = clanUGrupiRepository;
		this.grupaRepository = grupaRepository;
		this.obavjestenjeService = obavjestenjeService;
		this.clock = clock;
	}

	/**
	 * 10.12: zahtjevi na čekanju, jedan red po članu i programu, uz prvi sljedeći termin programa. Programi
	 * bez budućih termina se izostavljaju; tuđi sessionId daje praznu listu. Prvo najbliži termin, pa najstariji zahtjev.
	 */
	@Transactional(readOnly = true)
	public List<ZahtjevZaGrupniTreningDto> zahtjevi(Integer idTrenera, Integer idTermina) {
		List<PrijavaNaProgram> zahtjevi = prijavaRepository.zahtjeviZaTrenera(idTrenera, StatusPrijave.NA_CEKANJU,
				idTermina);
		if (zahtjevi.isEmpty()) {
			return List.of();
		}
		List<Integer> idGrupa = zahtjevi.stream().map(z -> z.getGrupa().getId()).distinct().toList();
		Map<Integer, Termin> sljedeci = terminRepository.sljedeciTermini(idGrupa, LocalDateTime.now(clock));
		Map<Integer, Long> brojClanova = clanUGrupiRepository.brojClanovaMapa(idGrupa);

		return zahtjevi.stream()
				.filter(z -> sljedeci.containsKey(z.getGrupa().getId()))
				.map(z -> {
					Grupa grupa = z.getGrupa();
					Termin termin = sljedeci.get(grupa.getId());
					Nalog clan = z.getClan().getNalog();
					return new ZahtjevZaGrupniTreningDto(z.getId(), clan.getId(),
							clan.getIme() + " " + clan.getPrezime(), termin.getId(), grupa.getNaziv(),
							termin.getVrijeme(), brojClanova.getOrDefault(grupa.getId(), 0L), grupa.getMaxClanova(),
							grupa.jeProgram(), z.getDatumZahtjeva());
				})
				// upit već daje redoslijed po datumu zahtjeva, a sortiranje je stabilno
				.sorted(Comparator.comparing(ZahtjevZaGrupniTreningDto::startTime)
						.thenComparing(ZahtjevZaGrupniTreningDto::sessionId))
				.toList();
	}

	/**
	 * 10.13: ACCEPTED upisuje člana u program i na sve njegove buduće termine, REJECTED postavlja status
	 * odbijen; član u oba slučaja dobija obavještenje. Grupa se zaključava kao u 10.10 (B1), pa
	 * istovremena prihvatanja i dodavanja ne mogu zauzeti isto posljednje mjesto; READ_COMMITTED
	 * da broj članova i status zahtjeva poslije zaključavanja budu svježi.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto obradi(Integer idTrenera, Integer idZahtjeva, OdlukaOZahtjevu odluka) {
		PrijavaNaProgram zahtjev = prijavaRepository.findById(idZahtjeva)
				.filter(z -> z.getGrupa().getTrener().getId().equals(idTrenera))
				.filter(z -> z.getClan().getNalog().isAktivan())
				.orElseThrow(() -> new ResursNijePronadjenException(ZAHTJEV_NE_POSTOJI));
		Grupa grupa = grupaRepository.zakljucaj(zahtjev.getGrupa().getId())
				.orElseThrow(() -> new ResursNijePronadjenException(ZAHTJEV_NE_POSTOJI));

		// status se čita ponovo poslije zaključavanja: druga obrada ili povlačenje (9.3) je mogla završiti u međuvremenu
		StatusPrijave status = prijavaRepository.statusZahtjeva(idZahtjeva)
				.orElseThrow(() -> new ResursNijePronadjenException(ZAHTJEV_NE_POSTOJI));
		if (status != StatusPrijave.NA_CEKANJU) {
			throw new KonfliktException(VEC_OBRADJEN);
		}
		LocalDateTime sada = LocalDateTime.now(clock);
		Termin sljedeci = terminRepository.sljedeciTermin(grupa.getId(), sada)
				.orElseThrow(() -> new KonfliktException("Termin je vec poceo."));

		Integer idClana = zahtjev.getClan().getNalog().getId();
		if (odluka == OdlukaOZahtjevu.ACCEPTED) {
			if (clanUGrupiRepository.brojClanova(grupa.getId()) >= grupa.getMaxClanova()) {
				throw new KonfliktException(GRUPA_POPUNJENA);
			}
			try {
				// trigger "Grupa je puna" u bazi je zadnja zaštita kapaciteta; dupli upis istog člana nije
				// moguć jer je grupa zaključana i status provjeren, a poslije greške sesija ne smije dalje u bazu
				clanUGrupiRepository.saveAndFlush(new ClanUGrupi(zahtjev.getClan(), grupa, LocalDate.now(clock)));
			} catch (DataIntegrityViolationException e) {
				throw new KonfliktException(GRUPA_POPUNJENA);
			}
			zahtjev.postaviStatus(StatusPrijave.PRIJAVLJEN);
			clanNaTerminuRepository.upisiNaBuduce(grupa.getId(), idClana, sada);
		} else {
			zahtjev.postaviStatus(StatusPrijave.ODBIJEN);
		}

		String odlucio = odluka == OdlukaOZahtjevu.ACCEPTED ? "prihvatio" : "odbio";
		obavjestenjeService.posalji(idClana, idTrenera, "Trener je " + odlucio + " vas zahtjev za prijavu na "
				+ OpisGrupe.na(grupa, sljedeci) + ".");
		return new PorukaDto(odluka == OdlukaOZahtjevu.ACCEPTED ? "Zahtjev je prihvacen." : "Zahtjev je odbijen.");
	}
}
