package org.etf.pumpd.dto;

/** Cardio vježba ima durationMinutes, a ostale numSets i numRepetitions; polja koja ne važe su null. */
public record VjezbaDto(Integer exerciseId, String name,Integer numSets, Integer numRepetitions, Integer durationMinutes) {

}
