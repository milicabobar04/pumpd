package org.etf.pumpd.dto;

/** Tier članarine sa mjesečnim cijenama: price je klasična, studentPrice studentska. */
public record TierClanarineDto(Integer tierId, String name, Double price, Double studentPrice) {

}
