package org.etf.pumpd.dto;

/** POST /api/trainer/programs - odgovor 201. programId je isti broj kao groupId, sessionCount broj napravljenih termina. */
public record KreiranjeProgramaOdgovor(Integer programId, int sessionCount, String message) {
}
