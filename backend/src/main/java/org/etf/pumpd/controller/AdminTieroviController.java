package org.etf.pumpd.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import org.etf.pumpd.dto.KreiranjeTieraOdgovor;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.TierZahtjev;
import org.etf.pumpd.service.TierClanarineService;

import jakarta.validation.Valid;

/**
 * Uređivanje cjenovnika članarina, samo ADMIN (pravilo /api/admin/** u SecurityConfig).
 * Pregled cjenovnika za sve uloge ostaje GET /api/membership-tiers.
 */
@RestController
@RequestMapping("/api/admin/membership-tiers")
public class AdminTieroviController {

	private final TierClanarineService tierService;

	public AdminTieroviController(TierClanarineService tierService) {
		this.tierService = tierService;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public KreiranjeTieraOdgovor dodaj(@Valid @RequestBody TierZahtjev zahtjev) {
		return tierService.dodaj(zahtjev);
	}

	@PutMapping("/{tierId}")
	public PorukaDto izmijeni(@PathVariable Integer tierId, @Valid @RequestBody TierZahtjev zahtjev) {
		return tierService.izmijeni(tierId, zahtjev);
	}

	@DeleteMapping("/{tierId}")
	public PorukaDto obrisi(@PathVariable Integer tierId) {
		return tierService.obrisi(tierId);
	}
}
