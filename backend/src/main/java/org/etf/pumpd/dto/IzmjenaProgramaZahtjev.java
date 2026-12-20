package org.etf.pumpd.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** PUT /api/trainer/programs/{programId} - tijelo zahtjeva. Datum početka i sedmični raspored se ne mijenjaju. */
public record IzmjenaProgramaZahtjev(
		@NotBlank(message = "Naziv programa je obavezan.")
		@Size(max = 45, message = "Naziv programa moze imati najvise 45 znakova.")
		String name,

		@NotNull(message = "Kapacitet je obavezan.")
		@Min(value = 1, message = "Kapacitet mora biti najmanje 1.")
		@Max(value = 100, message = "Kapacitet moze biti najvise 100.")
		Integer maxMembers,

		@NotNull(message = "Datum kraja je obavezan.")
		LocalDate endDate) {
}
