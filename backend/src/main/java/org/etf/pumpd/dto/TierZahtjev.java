package org.etf.pumpd.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * POST i PUT /api/admin/membership-tiers - tijelo zahtjeva (mjesečne cijene).
 * Da studentska cijena nije veća od klasične provjerava servis (poređenje dva polja).
 */
public record TierZahtjev(
		@NotBlank(message = "Naziv tiera je obavezan.")
		@Size(max = 45, message = "Naziv tiera moze imati najvise 45 znakova.")
		String name,

		@NotNull(message = "Cijena je obavezna.")
		@PositiveOrZero(message = "Cijena ne moze biti negativna.")
		@DecimalMax(value = "100000", message = "Cijena je prevelika.")
		Double price,

		@NotNull(message = "Studentska cijena je obavezna.")
		@PositiveOrZero(message = "Studentska cijena ne moze biti negativna.")
		@DecimalMax(value = "100000", message = "Studentska cijena je prevelika.")
		Double studentPrice) {

}
