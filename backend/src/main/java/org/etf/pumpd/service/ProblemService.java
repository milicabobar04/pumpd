package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;


import org.springframework.http.HttpStatus;
import org.springframework.stereotype.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;


import org.etf.pumpd.dto.*;
import org.etf.pumpd.repository.*;
import org.etf.pumpd.entity.*;
import org.etf.pumpd.enums.*;
import org.etf.pumpd.exception.ResursNijePronadjenException;



@Service
public class ProblemService {

	

	public ProblemService(ProblemRepository problemRepository, NalogRepository nalogRepository,
			AdministratorRepository administratorRepository, Clock clock) {
		super();
		this.problemRepository = problemRepository;
		this.nalogRepository = nalogRepository;
		this.administratorRepository = administratorRepository;
		this.clock = clock;
	}

	static final int MAX_DUZINA_NASLOVA= 150;
	static final int MAX_DUZINA_OPISA= 500;
	private final ProblemRepository problemRepository;
	private final NalogRepository nalogRepository;
	private final AdministratorRepository administratorRepository;
	private final Clock clock;
	
	
	
	@Transactional
	public PrijavaProblemaOdgovor prijavi(Integer korisnikId,PrijavaProblemaZahtjev zahtjev)
	{
		String naslov= obavezno(zahtjev.title(), "Naslov",MAX_DUZINA_NASLOVA);
		String opis= obavezno(zahtjev.description(), "Opis",MAX_DUZINA_OPISA);	
		
		Problem problem=new Problem();
		problem.setNaslov(naslov);
	    problem.setOpis(opis);
	    problem.setStatus(StatusProblema.UNPROCESSED);
	    problem.setVrijeme(LocalDateTime.now(clock));
	    problem.setPrijavio(pronadjiPrijavio(korisnikId));

	    Problem sacuvan = problemRepository.save(problem);
	    return new PrijavaProblemaOdgovor(sacuvan.getId(), sacuvan.getStatus(),"Problem je uspjesno prijavljen");
	}
	
	
	
	
	private Nalog pronadjiPrijavio(Integer korisnikId)
	{
		if(korisnikId==null)
		{
			return null;
		}
		return nalogRepository.findById(korisnikId).orElse(null);
	}
	
	private String obavezno(String vrijednost, String naziv,int maxDuzina)
	{
		String ocisceno= vrijednost==null?"": vrijednost.trim();
		if(ocisceno.isEmpty())
		{
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,naziv+" je obavezan");
			
		}
		if(ocisceno.length()>maxDuzina)
		{
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,naziv+" moze imati najvise "+maxDuzina+" znakova");
			
		}
		return ocisceno;
	}

	/**
	 * 4.2: prijavljeni problemi, po želji samo sa zadatim statusom i prijavljeni u periodu od-do
	 * (oba dana uključena). Svaki filter je neobavezan (null = bez tog filtera).
	 */
	@Transactional(readOnly = true)
	public List<ProblemDto> listaProblema(StatusProblema status, LocalDate od, LocalDate doDatuma)
	{
		if (od != null && doDatuma != null && od.isAfter(doDatuma)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Datum from ne moze biti poslije datuma to.");
		}
		// kolona vrijeme je DATETIME bez dijelova sekunde, pa je 23:59:59 zadnji trenutak u danu
		return problemRepository.pretraga(status,
				od == null ? null : od.atStartOfDay(),
				doDatuma == null ? null : doDatuma.atTime(23, 59, 59)).stream()
				.map(p -> new ProblemDto(p.getId(), p.getNaslov(), p.getOpis(), p.getStatus(),
						p.getVrijeme().toLocalDate()))
				.toList();
	}

	/**
	 * 4.3: admin mijenja status problema i postaje onaj koji ga je (zadnji) obradio.
	 * Isti status kao postojeći nije greška.
	 */
	@Transactional
	public PromjenaStatusaProblemaOdgovor promijeniStatus(Integer issueId, StatusProblema status, Integer idAdmina)
	{
		Problem problem = problemRepository.findById(issueId)
				.orElseThrow(() -> new ResursNijePronadjenException("Problem ne postoji."));
		problem.setStatus(status);
		problem.setObradio(administratorRepository.getReferenceById(idAdmina));
		problemRepository.save(problem);
		return new PromjenaStatusaProblemaOdgovor(problem.getId(), problem.getStatus(),
				"Status problema je promijenjen.");
	}
}
