package org.etf.pumpd.dto;

import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.*;

/**
 * 11.6: cijena se određuje preko tiera (tierId i isStudent). Dok aplikacija ne pređe na tierove,
 * prima se i ručno unesena cijena (price), ali nikad oboje.
 */
public record IzmjenaClanarineZahtjev(@NotNull(message="Datum uplate je obavezan.") LocalDate paymentDate,
		@NotNull(message="Datum isteka je obavezan.")LocalDate validUntil,
		@PositiveOrZero(message="Cijena ne moze biti negativna.")
		@DecimalMax(value="100000",message="Cijena je prevelika.")Double price,
		Integer tierId,
		@JsonProperty("isStudent") Boolean isStudent) {

	@AssertTrue(message="Posaljite ili tierId ili price (samo jedno).")
	public boolean isNacinCijene() {
		return (tierId == null) != (price == null);
	}

	/** Bez isStudent važi klasična cijena. */
	public boolean student() {
		return Boolean.TRUE.equals(isStudent);
	}
}
