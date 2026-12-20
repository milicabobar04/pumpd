package org.etf.pumpd.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.etf.pumpd.dto.TierClanarineDto;
import org.etf.pumpd.service.ClanarinaService;

/** Cjenovnik članarina, za sve prijavljene korisnike (SecurityConfig: anyRequest). */
@RestController
@RequestMapping("/api/membership-tiers")
public class TieroviClanarineController {

	private final ClanarinaService clanarinaService;

	public TieroviClanarineController(ClanarinaService clanarinaService) {
		this.clanarinaService = clanarinaService;
	}

	@GetMapping
	public List<TierClanarineDto> tierovi() {
		return clanarinaService.tierovi();
	}
}
