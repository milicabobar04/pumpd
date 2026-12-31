package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.TerminGrupnogTreningaDto;
import org.etf.pumpd.dto.ZahtjevZaPrijavuOdgovor;
import org.etf.pumpd.entity.Clan;
import org.etf.pumpd.entity.ClanUGrupiId;
import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.Nalog;
import org.etf.pumpd.entity.PrijavaNaProgram;
import org.etf.pumpd.entity.Termin;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.enums.StatusPrijaveClana;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.ClanNaTerminuRepository;
import org.etf.pumpd.repository.ClanRepository;
import org.etf.pumpd.repository.ClanUGrupiRepository;
import org.etf.pumpd.repository.GrupaRepository;
import org.etf.pumpd.repository.PrijavaNaProgramRepository;
import org.etf.pumpd.repository.TerminRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Članova strana grupnih treninga (9.x). Prijava važi za cijeli program, odnosno za sve njegove termine. */
@Service
public class GrupniTreninziService {

	static final String TERMIN_NE_POSTOJI = "Termin ne postoji.";
	static final String ZAHTJEV_VEC_POSLAT = "Zahtjev je vec poslat.";
	static final String NIJE_PRIJAVLJEN = "Niste prijavljeni na termin niti imate zahtjev na cekanju.";

	private final TerminRepository terminRepository;
	private final GrupaRepository grupaRepository;
	private final ClanUGrupiRepository clanUGrupiRepository;
	private final PrijavaNaProgramRepository prijavaRepository;
	private final ClanNaTerminuRepository clanNaTerminuRepository;
	private final ClanRepository clanRepository;
	private final ObavjestenjeService obavjestenjeService;
	private final Clock clock;

	public GrupniTreninziService(TerminRepository terminRepository, GrupaRepository grupaRepository,
			ClanUGrupiRepository clanUGrupiRepository, PrijavaNaProgramRepository prijavaRepository,
			ClanNaTerminuRepository clanNaTerminuRepository, ClanRepository clanRepository,
			ObavjestenjeService obavjestenjeService, Clock clock) {
		this.terminRepository = terminRepository;
		this.grupaRepository = grupaRepository;
		this.clanUGrupiRepository = clanUGrupiRepository;
		this.prijavaRepository = prijavaRepository;
		this.clanNaTerminuRepository = clanNaTerminuRepository;
		this.clanRepository = clanRepository;
		this.obavjestenjeService = obavjestenjeService;
		this.clock = clock;
	}

	/**
	 * 9.1: bez datuma termini od danas nadalje, sa datumom termini tog dana; opciono samo jednog
	 * trenera. idClana != null (član) dodaje enrollmentStatus, a za radnika (null) polje izostaje.
	 * Broj članova i statusi se čitaju sa po jednim upitom za sve termine.
	 */
	@Transactional(readOnly = true)
	public List<TerminGrupnogTreningaDto> pregled(Integer idClana, LocalDate datum, Integer idTrenera) {
		return pregled(idClana, datum, idTrenera, false);
	}

	/**
	 * 9.1 sa filterom "moji termini" (samoMoji, samo za člana): termini programa na koje je član
	 * prihvaćen (ACCEPTED) ili čeka odobrenje (PENDING). Isti upiti, pa se samo odbacuju ostali termini.
	 */
	@Transactional(readOnly = true)
	public List<TerminGrupnogTreningaDto> pregled(Integer idClana, LocalDate datum, Integer idTrenera,
			boolean samoMoji) {
		List<TerminGrupnogTreningaDto> svi = sviTermini(idClana, datum, idTrenera);
		return samoMoji ? svi.stream().filter(t -> StatusPrijaveClana.jeMoj(t.enrollmentStatus())).toList() : svi;
	}

	private List<TerminGrupnogTreningaDto> sviTermini(Integer idClana, LocalDate datum, Integer idTrenera) {
		LocalDateTime od = (datum != null ? datum : LocalDate.now(clock)).atStartOfDay();
		LocalDateTime doVremena = datum != null ? datum.plusDays(1).atStartOfDay() : null;
		List<Termin> termini = terminRepository.pregledTermina(od, doVremena, idTrenera);
		if (termini.isEmpty()) {
			return List.of();
		}

		List<Integer> idGrupa = termini.stream().map(t -> t.getGrupa().getId()).distinct().toList();
		Map<Integer, Long> brojClanova = clanUGrupiRepository
				.brojClanovaPoGrupama(idGrupa)
				.stream()
				.collect(Collectors.toMap(red -> (Integer) red[0], red -> (Long) red[1]));
		// svi termini iste grupe imaju isti status, jer je prijava na cijeli program
		Map<Integer, StatusPrijave> prijave = idClana == null ? Map.of()
				: prijavaRepository.prijaveClana(idClana, idGrupa)
						.stream()
						.collect(Collectors.toMap(p -> p.getGrupa().getId(), PrijavaNaProgram::getStatus));

		return termini.stream().map(t -> {
			Nalog trener = t.getTrener().getNalog();
			StatusPrijaveClana status = idClana == null ? null
					: StatusPrijaveClana.iz(prijave.get(t.getGrupa().getId()));
			return new TerminGrupnogTreningaDto(t.getId(), t.getGrupa().getId(), t.getGrupa().getNaziv(),
					t.getTrener().getId(), trener.getIme() + " " + trener.getPrezime(), t.getVrijeme(),
					t.getTrajanjeMinuta(), brojClanova.getOrDefault(t.getGrupa().getId(), 0L),
					t.getGrupa().getMaxClanova(), t.getGrupa().jeProgram(), status);
		}).toList();
	}

	/**
	 * 9.2: zahtjev za prijavu na cijeli program kojem termin pripada (PENDING). Moguće je dok program ima
	 * bar jedan termin koji nije počeo. Odbijen zahtjev se ponavlja u istom redu, pa requestId ostaje isti.
	 * Mjesto zauzimaju samo prihvaćeni članovi (clan_u_grupi), a kapacitet se ponovo provjerava pri
	 * prihvatanju (10.13). Grupa se zaključava kao u 10.10 i 10.13, pa su prijava i odluka trenera uvijek
	 * jedna poslije druge; READ_COMMITTED da se poslije čekanja vidi svježe stanje. Trener dobija obavještenje.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public ZahtjevZaPrijavuOdgovor posaljiZahtjev(Integer idTermina, Integer idClana) {
		Termin termin = terminRepository.saGrupomITrenerom(idTermina)
				.filter(t -> t.getTrener().getNalog().isAktivan())
				.orElseThrow(() -> new ResursNijePronadjenException(TERMIN_NE_POSTOJI));
		Grupa grupa = grupaRepository.zakljucaj(termin.getGrupa().getId())
				.orElseThrow(() -> new ResursNijePronadjenException(TERMIN_NE_POSTOJI));
		Termin sljedeci = terminRepository.sljedeciTermin(grupa.getId(), LocalDateTime.now(clock))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Termin je vec poceo."));
		LocalDate danas = LocalDate.now(clock);
		PrijavaNaProgram prijava = prijavaRepository.prijavaClana(grupa.getId(), idClana).orElse(null);
		if (prijava != null) {
			switch (prijava.getStatus()) {
				case NA_CEKANJU -> throw new KonfliktException(ZAHTJEV_VEC_POSLAT);
				case PRIJAVLJEN, PRISUTAN -> throw new KonfliktException(
						"Vec ste prijavljeni na " + OpisGrupe.rijecNa(grupa) + ".");
				case ODBIJEN -> { }
			}
		}
		if (clanUGrupiRepository.brojClanova(grupa.getId()) >= grupa.getMaxClanova()) {
			throw new KonfliktException(grupa.jeProgram() ? "Program je popunjen." : "Termin je popunjen.");
		}

		Clan clan = clanRepository.pronadjiAktivnog(idClana)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Potrebna je prijava."));
		if (prijava != null) {
			prijava.ponoviZahtjev(danas);
		} else {
			try {
				// zadnja zaštita je UNIQUE (grupa, clan) u bazi
				prijava = prijavaRepository.saveAndFlush(
						new PrijavaNaProgram(clan, grupa, StatusPrijave.NA_CEKANJU, danas));
			} catch (DataIntegrityViolationException e) {
				throw new KonfliktException(ZAHTJEV_VEC_POSLAT);
			}
		}

		Nalog nalogClana = clan.getNalog();
		obavjestenjeService.posalji(termin.getTrener().getId(), idClana,
				nalogClana.getIme() + " " + nalogClana.getPrezime() + " je poslao zahtjev za prijavu na "
						+ OpisGrupe.na(grupa, sljedeci) + ".");
		return new ZahtjevZaPrijavuOdgovor(prijava.getId(), StatusPrijaveClana.PENDING,
				"Zahtjev za prijavu je poslat.");
	}

	/**
	 * 9.3: zahtjev na čekanju se povlači (briše), a prihvaćen član se odjavljuje sa cijelog programa, uz
	 * obavještenje treneru: gubi buduće termine, a prošli ostaju u istoriji. Kad su svi termini počeli,
	 * odjava više nije moguća. Grupa obrisanog trenera ne smeta: član i tada može ukloniti svoju prijavu.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto odjava(Integer idTermina, Integer idClana) {
		Termin termin = terminRepository.saGrupomITrenerom(idTermina)
				.orElseThrow(() -> new ResursNijePronadjenException(NIJE_PRIJAVLJEN));
		Grupa grupa = grupaRepository.zakljucaj(termin.getGrupa().getId())
				.orElseThrow(() -> new ResursNijePronadjenException(NIJE_PRIJAVLJEN));
		PrijavaNaProgram prijava = prijavaRepository.prijavaClana(grupa.getId(), idClana)
				.filter(p -> p.getStatus() == StatusPrijave.NA_CEKANJU || p.getStatus().jePrihvacen())
				.orElseThrow(() -> new ResursNijePronadjenException(NIJE_PRIJAVLJEN));
		if (prijava.getStatus() == StatusPrijave.NA_CEKANJU) {
			prijavaRepository.delete(prijava);
			return new PorukaDto("Zahtjev za prijavu je povucen.");
		}

		LocalDateTime sada = LocalDateTime.now(clock);
		Termin sljedeci = terminRepository.sljedeciTermin(grupa.getId(), sada)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Termin je vec poceo, odjava nije moguca."));
		Nalog nalogClana = prijava.getClan().getNalog();
		prijavaRepository.delete(prijava);
		clanUGrupiRepository.deleteById(new ClanUGrupiId(idClana, grupa.getId()));
		clanNaTerminuRepository.obrisiBuduce(grupa.getId(), idClana, sada);

		if (termin.getTrener().getNalog().isAktivan()) {
			obavjestenjeService.posalji(termin.getTrener().getId(), idClana,
					nalogClana.getIme() + " " + nalogClana.getPrezime() + " se odjavio sa "
							+ OpisGrupe.sa(grupa, sljedeci) + ".");
		}
		return new PorukaDto("Odjavljeni ste sa " + OpisGrupe.rijecSa(grupa) + ".");
	}
}
