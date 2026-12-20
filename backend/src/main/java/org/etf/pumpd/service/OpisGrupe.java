package org.etf.pumpd.service;

import java.time.format.DateTimeFormatter;

import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.Termin;

/**
 * Tekst za poruke i obavještenja o grupnim treninzima: program se navodi samo po nazivu (član je
 * prijavljen na sve termine), a jednokratni trening po nazivu i vremenu svog termina.
 */
final class OpisGrupe {

	private static final DateTimeFormatter FORMAT_VREMENA = DateTimeFormatter.ofPattern("dd.MM.yyyy. 'u' HH:mm");

	private OpisGrupe() {
	}

	/** „prijava na ...“ */
	static String na(Grupa grupa, Termin termin) {
		return rijecNa(grupa) + " " + naziv(grupa, termin);
	}

	/** „odjava sa ...“ */
	static String sa(Grupa grupa, Termin termin) {
		return rijecSa(grupa) + " " + naziv(grupa, termin);
	}

	/** „dodat u ...“ */
	static String uGrupu(Grupa grupa, Termin termin) {
		return (grupa.jeProgram() ? "program " : "grupu ") + naziv(grupa, termin);
	}

	/** „uklonjen iz ...“ */
	static String izGrupe(Grupa grupa, Termin termin) {
		return (grupa.jeProgram() ? "programa " : "grupe ") + naziv(grupa, termin);
	}

	static String rijecNa(Grupa grupa) {
		return grupa.jeProgram() ? "program" : "termin";
	}

	static String rijecSa(Grupa grupa) {
		return grupa.jeProgram() ? "programa" : "termina";
	}

	private static String naziv(Grupa grupa, Termin termin) {
		String naziv = "\"" + grupa.getNaziv() + "\"";
		return grupa.jeProgram() ? naziv : naziv + " (" + FORMAT_VREMENA.format(termin.getVrijeme()) + ")";
	}
}
