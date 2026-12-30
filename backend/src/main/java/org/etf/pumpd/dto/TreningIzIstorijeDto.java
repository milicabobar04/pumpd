package org.etf.pumpd.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import org.etf.pumpd.enums.VrstaTreninga;

import com.fasterxml.jackson.annotation.JsonFormat;

/**
 * 2.4 GET /api/users/training-history - jedan trening. trainingId je id termina (GROUP) ili id
 * dolaska (SOLO), pa je jedinstven tek zajedno sa type.
 *
 * startTime, durationMinutes i trainerName služe kalendaru (moji i prošli treninzi), da za prošle
 * dane ne mora posebno tražiti termine: GROUP ima vrijeme i trajanje termina i ime trenera; SOLO ima
 * vrijeme ulaska, trajanje boravka (null ako izlazak nije evidentiran) i trainerName = null.
 */
public record TreningIzIstorijeDto(
		Integer trainingId,
		String name,
		LocalDate date,
		VrstaTreninga type,
		@JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss") LocalDateTime startTime,
		Integer durationMinutes,
		String trainerName) {

	/** Samo osnovna polja (stariji oblik, npr. u testovima koji ne provjeravaju vrijeme). */
	public TreningIzIstorijeDto(Integer trainingId, String name, LocalDate date, VrstaTreninga type) {
		this(trainingId, name, date, type, null, null, null);
	}
}
