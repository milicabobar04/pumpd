package org.etf.pumpd.dto;

import java.time.DayOfWeek;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Sedmični termin programa, u zahtjevu i u odgovoru: dan (MONDAY ... SUNDAY), vrijeme HH:mm i trajanje. */
public record TerminProgramaDto(
		@NotNull(message = "Dan je obavezan.")
		DayOfWeek dayOfWeek,

		@NotNull(message = "Vrijeme pocetka je obavezno.")
		@JsonFormat(pattern = "HH:mm")
		LocalTime startTime,

		@NotNull(message = "Trajanje je obavezno.")
		@Min(value = 15, message = "Trajanje mora biti najmanje 15 minuta.")
		@Max(value = 300, message = "Trajanje moze biti najvise 300 minuta.")
		Integer durationMinutes) {
}
