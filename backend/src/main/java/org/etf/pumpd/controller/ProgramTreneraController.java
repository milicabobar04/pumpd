package org.etf.pumpd.controller;

import org.etf.pumpd.dto.IzmjenaProgramaZahtjev;
import org.etf.pumpd.dto.KreiranjeProgramaOdgovor;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.ProgramZahtjev;
import org.etf.pumpd.security.TrenutniKorisnik;
import org.etf.pumpd.service.ProgramTreneraService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/** Trenerovi programi. Samo TRAINER (pravilo /api/trainer/** u SecurityConfig). */
@RestController
@RequestMapping("/api/trainer/programs")
public class ProgramTreneraController {

	private final ProgramTreneraService programService;
	private final TrenutniKorisnik trenutniKorisnik;

	public ProgramTreneraController(ProgramTreneraService programService, TrenutniKorisnik trenutniKorisnik) {
		this.programService = programService;
		this.trenutniKorisnik = trenutniKorisnik;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public KreiranjeProgramaOdgovor kreiraj(@Valid @RequestBody ProgramZahtjev zahtjev) {
		return programService.kreiraj(trenutniKorisnik.obavezanId(), zahtjev);
	}

	@PutMapping("/{programId}")
	public PorukaDto izmijeni(@PathVariable Integer programId, @Valid @RequestBody IzmjenaProgramaZahtjev zahtjev) {
		return programService.izmijeni(trenutniKorisnik.obavezanId(), programId, zahtjev);
	}

	@DeleteMapping("/{programId}")
	public PorukaDto ukini(@PathVariable Integer programId) {
		return programService.ukini(trenutniKorisnik.obavezanId(), programId);
	}
}
