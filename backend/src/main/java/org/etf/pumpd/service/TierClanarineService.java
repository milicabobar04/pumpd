package org.etf.pumpd.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import org.etf.pumpd.dto.KreiranjeTieraOdgovor;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.TierZahtjev;
import org.etf.pumpd.entity.TierClanarine;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.TierClanarineRepository;

/**
 * Administrator uređuje cjenovnik članarina (tierove). Pregled cjenovnika je u ClanarinaService.
 *
 * Pravila: naziv je jedinstven (409), studentska cijena nije veća od klasične (400). Promjena cijene
 * ne mijenja već uplaćene članarine, jer svaka pamti cijenu iz trenutka uplate. Tier koji koristi
 * bar jedna članarina se ne briše (409), da istorija uplata ostane tačna; njemu se mogu mijenjati cijene.
 */
@Service
public class TierClanarineService {

	private final TierClanarineRepository tierRepository;

	public TierClanarineService(TierClanarineRepository tierRepository) {
		this.tierRepository = tierRepository;
	}

	@Transactional
	public KreiranjeTieraOdgovor dodaj(TierZahtjev zahtjev) {
		String naziv = provjeri(zahtjev, null);
		TierClanarine tier = tierRepository.save(new TierClanarine(naziv, zahtjev.price(), zahtjev.studentPrice()));
		return new KreiranjeTieraOdgovor(tier.getId(), "Tier je dodat.");
	}

	@Transactional
	public PorukaDto izmijeni(Integer idTiera, TierZahtjev zahtjev) {
		TierClanarine tier = ucitaj(idTiera);
		String naziv = provjeri(zahtjev, idTiera);
		tier.izmijeni(naziv, zahtjev.price(), zahtjev.studentPrice());
		return new PorukaDto("Tier je izmijenjen. Nove cijene vaze za sljedece uplate.");
	}

	@Transactional
	public PorukaDto obrisi(Integer idTiera) {
		TierClanarine tier = ucitaj(idTiera);
		long brojClanarina = tierRepository.brojClanarina(idTiera);
		if (brojClanarina > 0) {
			throw new KonfliktException("Tier koristi " + brojClanarina
					+ " clanarina, pa se ne moze obrisati. Cijene mu se mogu promijeniti.");
		}
		tierRepository.delete(tier);
		return new PorukaDto("Tier je obrisan.");
	}

	private TierClanarine ucitaj(Integer idTiera) {
		return tierRepository.findById(idTiera)
				.orElseThrow(() -> new ResursNijePronadjenException("Tier clanarine ne postoji."));
	}

	/** Vraća očišćen naziv; 400 ako je studentska cijena veća od klasične, 409 ako je naziv zauzet. */
	private String provjeri(TierZahtjev zahtjev, Integer idTiera) {
		if (zahtjev.studentPrice() > zahtjev.price()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Studentska cijena ne moze biti veca od klasicne.");
		}
		String naziv = zahtjev.name().trim();
		if (tierRepository.nazivZauzet(naziv, idTiera)) {
			throw new KonfliktException("Tier sa nazivom \"" + naziv + "\" vec postoji.");
		}
		return naziv;
	}
}
