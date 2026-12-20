package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;

import org.etf.pumpd.dto.*;
import org.etf.pumpd.entity.*;
import org.etf.pumpd.enums.StatusPracenja;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;

import java.util.*;
import java.util.stream.Stream;

import org.etf.pumpd.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GrupaTreneraService {

	public GrupaTreneraService(TerminRepository terminRepository, GrupaRepository grupaRepository,
			ClanUGrupiRepository clanUGrupiRepository, ClanNaTerminuRepository clanNaTerminuRepository,
			PrijavaNaProgramRepository prijavaRepository,
			ClanRepository clanRepository, PracenjeRepository pracenjeRepository,
			ObavjestenjeService obavjestenjeService, Clock clock) {
		super();
		this.terminRepository = terminRepository;
		this.grupaRepository = grupaRepository;
		this.clanUGrupiRepository = clanUGrupiRepository;
		this.clanNaTerminuRepository = clanNaTerminuRepository;
		this.prijavaRepository = prijavaRepository;
		this.clanRepository = clanRepository;
		this.pracenjeRepository = pracenjeRepository;
		this.obavjestenjeService = obavjestenjeService;
		this.clock = clock;
	}

	private final TerminRepository terminRepository;
	private final GrupaRepository grupaRepository;
	private final ClanUGrupiRepository clanUGrupiRepository;
	private final ClanNaTerminuRepository clanNaTerminuRepository;
	private final PrijavaNaProgramRepository prijavaRepository;
	private final ClanRepository clanRepository;
	private final PracenjeRepository pracenjeRepository;
	private final ObavjestenjeService obavjestenjeService;
	private final Clock clock;
	
	@Transactional(readOnly=true)
	public List<GrupaDto> listaGrupa(Integer idTrenera)
	{
		LocalDateTime sada=sada();
		List<Termin> termini=terminRepository.terminiTrenera(idTrenera);
		Stream<Termin> predstojeci=termini.stream().filter(t->!t.jePoceo(sada)).sorted(Comparator.comparing(Termin::getVrijeme));
		Stream<Termin> prosli=termini.stream().filter(t->t.jePoceo(sada)).sorted(Comparator.comparing(Termin::getVrijeme).reversed());
		// jedan red po grupi: program se prikazuje sa prvim sljedećim terminom, a završen sa posljednjim
		Map<Integer,Termin> poGrupi=new LinkedHashMap<>();
		Stream.concat(predstojeci,prosli).forEach(t->poGrupi.putIfAbsent(t.getGrupa().getId(),t));
		// broj članova za sve grupe trenera jednim upitom (ne jedan upit po grupi)
		Map<Integer,Long> brojClanova=clanUGrupiRepository.brojClanovaMapa(poGrupi.keySet());
		return poGrupi.values().stream().map(t->new GrupaDto(t.getGrupa().getId(),t.getId(),t.getGrupa().getNaziv(),t.getVrijeme(),brojClanova.getOrDefault(t.getGrupa().getId(),0L),t.getGrupa().getMaxClanova(),t.getGrupa().jeProgram())).toList();
	}
	
	@Transactional(readOnly=true)
	public List<ClanGrupeDto> clanoviGrupe(Integer idTrenera,Integer idGrupe)
	{
		ucitajSvojuGrupu(idTrenera,idGrupe);
		return clanUGrupiRepository.clanoviGrupe(idGrupe).stream().map(cg->{
			Nalog nalog =cg.getClan().getNalog();
			return new ClanGrupeDto(nalog.getId(),nalog.getIme(),nalog.getPrezime());
		}).toList();
	}
	
	// READ_COMMITTED: nakon čekanja na zaključanu grupu, brojanje članova mora vidjeti
	// članove koje je u međuvremenu upisala druga transakcija (MySQL podrazumijeva REPEATABLE READ,
	// koji bi vratio stari broj, pa bi dva istovremena dodavanja zauzela isto posljednje mjesto).
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto dodajClana(Integer idTrenera,Integer idGrupe,Integer idClana)
	{
		ucitajSvojuGrupu(idTrenera,idGrupe);
		LocalDateTime sada=sada();
		Termin sljedeci=sljedeciTermin(idGrupe,sada);
		Clan clan=clanRepository.pronadjiAktivnog(idClana).orElseThrow(()->new ResursNijePronadjenException("Clan ne postoji."));
		boolean pratilac=pracenjeRepository.findByTrenerIdAndClanId(idTrenera,idClana).filter(p->p.getStatus()==StatusPracenja.ACCEPTED).isPresent();
		if(!pratilac)
		{
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Clan vas ne prati, u grupu se mogu dodati samo pratioci.");
		}
		Grupa grupa=grupaRepository.zakljucaj(idGrupe).orElseThrow();
		if(clanUGrupiRepository.existsById(new ClanUGrupiId(idClana,idGrupe)))
		{
			throw new KonfliktException("Clan je vec u grupi.");
		}
		if(clanUGrupiRepository.brojClanova(idGrupe)>= grupa.getMaxClanova())
		{
			throw new KonfliktException("Grupa je puna.");
		}
		LocalDate danas=LocalDate.now(clock);
		clanUGrupiRepository.save(new ClanUGrupi(clan,grupa,danas));
		// zahtjev koji je član već poslao postaje prihvaćen i zadržava requestId
		prijavaRepository.prijavaClana(idGrupe,idClana).ifPresentOrElse(
				prijava->prijava.postaviStatus(StatusPrijave.PRIJAVLJEN),
				()->prijavaRepository.save(new PrijavaNaProgram(clan,grupa,StatusPrijave.PRIJAVLJEN,danas)));
		clanNaTerminuRepository.upisiNaBuduce(idGrupe,idClana,sada);
		obavjestenjeService.posalji(idClana,idTrenera,"Trener vas je dodao u "+OpisGrupe.uGrupu(grupa,sljedeci)+".");
		return new PorukaDto("Clan je dodat u grupu.");
	}
	
	// Prošli termini ostaju u istoriji člana, uklanjaju se samo budući.
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto ukloniClana(Integer idTrenera,Integer idGrupe,Integer idClana)
	{
		ucitajSvojuGrupu(idTrenera,idGrupe);
		LocalDateTime sada=sada();
		Termin sljedeci=sljedeciTermin(idGrupe,sada);
		Grupa grupa=grupaRepository.zakljucaj(idGrupe).orElseThrow();
		
		ClanUGrupi clanUGrupi= clanUGrupiRepository.findById(new ClanUGrupiId(idClana,idGrupe)).orElseThrow(()->new ResursNijePronadjenException("Clan nije u ovoj grupi."));
		clanUGrupiRepository.delete(clanUGrupi);
		prijavaRepository.prijavaClana(idGrupe,idClana).ifPresent(prijavaRepository::delete);
		clanNaTerminuRepository.obrisiBuduce(idGrupe,idClana,sada);
		obavjestenjeService.posalji(idClana,idTrenera,"Trener vas je uklonio iz "+OpisGrupe.izGrupe(grupa,sljedeci)+".");
		return new PorukaDto("Clan je uklonjen iz grupe.");
	}
	
	private Grupa ucitajSvojuGrupu(Integer idTrenera,Integer idGrupe)
	{
		Grupa grupa=grupaRepository.findById(idGrupe).orElseThrow(()->new ResursNijePronadjenException("Grupa ne postoji."));
		if(!grupa.getTrener().getId().equals(idTrenera))
		{
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Nemate pristup ovoj grupi.");
		}
		return grupa;
	}
	
	/** Članovi se mijenjaju dok grupa ima bar jedan termin koji nije počeo. */
	private Termin sljedeciTermin(Integer idGrupe,LocalDateTime sada)
	{
		return terminRepository.sljedeciTermin(idGrupe,sada).orElseThrow(
				()->new KonfliktException("Termin je vec poceo. Clanovi grupe se vise ne mogu mijenjati."));
	}
	
	private LocalDateTime sada()
	{
		return LocalDateTime.now(clock);
	}
}
