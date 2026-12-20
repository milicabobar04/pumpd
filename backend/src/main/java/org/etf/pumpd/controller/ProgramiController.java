package org.etf.pumpd.controller;

import java.util.List;

import org.etf.pumpd.dto.ProgramDto;
import org.etf.pumpd.enums.Uloga;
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

	/** enrollmentStatus samo za člana, pa se ostalima id ne prosljeđuje. */
	@GetMapping
	public List<ProgramDto> pregled(@RequestParam(required = false) Integer trainerId) {
		Integer idClana = trenutniKorisnik.obaveznaUloga() == Uloga.MEMBER ? trenutniKorisnik.obavezanId() : null;
		return programiService.pregled(idClana, trainerId);
	}
}
