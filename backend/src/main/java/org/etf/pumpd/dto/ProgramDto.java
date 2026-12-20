package org.etf.pumpd.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.etf.pumpd.enums.StatusPrijaveClana;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * GET /api/programs - jedan program. nextSessionId je prvi sljedeći termin i preko njega ide prijava
 * (9.2, 9.3), koja važi za cijeli program. enrollmentStatus postoji samo za člana.
 */
public record ProgramDto(
		Integer programId,
		String name,
		Integer trainerId,
		String trainerName,
		LocalDate startDate,
		LocalDate endDate,
		List<TerminProgramaDto> schedule,
		Integer nextSessionId,
		@JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss") LocalDateTime nextSessionTime,
		long enrolledCount,
		Integer maxMembers,
		@JsonInclude(JsonInclude.Include.NON_NULL) StatusPrijaveClana enrollmentStatus) {
}
