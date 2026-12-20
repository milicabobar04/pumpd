package org.etf.pumpd.dto;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** POST /api/trainer/programs - tijelo zahtjeva. */
public record ProgramZahtjev(
		@NotBlank(message = "Naziv programa je obavezan.")
		@Size(max = 45, message = "Naziv programa moze imati najvise 45 znakova.")
		String name,

		@NotNull(message = "Kapacitet je obavezan.")
		@Min(value = 1, message = "Kapacitet mora biti najmanje 1.")
		@Max(value = 100, message = "Kapacitet moze biti najvise 100.")
		Integer maxMembers,

		@NotNull(message = "Datum pocetka je obavezan.")
		LocalDate startDate,

		@NotNull(message = "Datum kraja je obavezan.")
		LocalDate endDate,

		@NotEmpty(message = "Program mora imati bar jedan sedmicni termin.")
		@Size(max = 14, message = "Program moze imati najvise 14 sedmicnih termina.")
		List<@NotNull(message = "Sedmicni termin je obavezan.") @Valid TerminProgramaDto> schedule) {
}
