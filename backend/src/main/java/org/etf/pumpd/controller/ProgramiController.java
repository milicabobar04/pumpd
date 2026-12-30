package org.etf.pumpd.controller;

import java.util.List;

import org.etf.pumpd.dto.ProgramDto;
import org.etf.pumpd.enums.StatusPrijaveClana;
import org.etf.pumpd.enums.Uloga;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.etf.pumpd.security.TrenutniKorisnik;
import org.etf.pumpd.service.ProgramiService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Pregled programa: MEMBER, WORKER i TRAINER (pravilo u SecurityConfig). Prijava ide kroz 9.2 i 9.3. */
@RestController
@RequestMapping("/api/programs")
public class ProgramiController {

	private final ProgramiService programiService;
	private final TrenutniKorisnik trenutniKorisnik;

	public ProgramiController(ProgramiService programiService, TrenutniKorisnik trenutniKorisnik) {
		this.programiService = programiService;
		this.trenutniKorisnik = trenutniKorisnik;
	}

	/**
	 * enrollmentStatus samo za člana, pa se ostalima id ne prosljeđuje.
	 * mine=true (samo član): samo programi na koje je prihvaćen ili čeka odobrenje.
	 */
	@GetMapping
	public List<ProgramDto> pregled(@RequestParam(required = false) Integer trainerId,
			@RequestParam(defaultValue = "false") boolean mine) {
		Integer idClana = trenutniKorisnik.obaveznaUloga() == Uloga.MEMBER ? trenutniKorisnik.obavezanId() : null;
		if (mine && idClana == null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Parametar mine postoji samo za clana.");
		}
		List<ProgramDto> programi = programiService.pregled(idClana, trainerId);
		// "moji programi": prihvaćen ili čeka odobrenje
		return mine ? programi.stream().filter(p -> StatusPrijaveClana.jeMoj(p.enrollmentStatus())).toList() : programi;
	}
}
