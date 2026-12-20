package org.etf.pumpd.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;

/**
 * 11.8 i 11.9: tijelo zahtjeva. Član se prepoznaje ili po QR kodu sa kartice, ili po emailu (kad
 * radnik ručno evidentira dolazak). Šalje se tačno jedno od ta dva polja.
 */
public record EvidencijaDolaskaZahtjev(
		@Size(max = 64, message = "QR kod moze imati najvise 64 znaka.")
		String qrCode,

		@Size(max = 100, message = "Email moze imati najvise 100 znakova.")
		String email) {

	/** Prazno polje se računa kao da nije poslano. */
	@AssertTrue(message = "Posaljite ili QR kod ili email clana (samo jedno).")
	public boolean isPodatakOClanu() {
		return imaTekst(qrCode) != imaTekst(email);
	}

	public boolean poEmailu() {
		return imaTekst(email);
	}

	private static boolean imaTekst(String vrijednost) {
		return vrijednost != null && !vrijednost.isBlank();
	}
}
