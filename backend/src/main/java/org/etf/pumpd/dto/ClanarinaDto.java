package org.etf.pumpd.dto;

import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonProperty;

/** tierId i tierName su null za članarinu sa ručno unesenom cijenom. */
public record ClanarinaDto(LocalDate paymentDate, LocalDate validUntil, Double price,@JsonProperty("isActive") boolean isActive,
		Integer tierId, String tierName, @JsonProperty("isStudent") boolean isStudent) {

}
