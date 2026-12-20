package org.etf.pumpd.dto;

import jakarta.validation.constraints.*;

/**
 * Vježba u planu (3.3, 3.4): ili vježba sa serijama (numSets i numRepetitions), ili cardio vježba
 * izražena u minutama (durationMinutes). Nikad oboje.
 */
public record VjezbaZahtjev(
		Integer exerciseId,
		@NotBlank(message="Naziv vjezbe je obavezan.")
		@Size(max=45,message="Naziv vjezbe moze imati najvise 45 znakova") String name,
		@Min(value=1,message="Broj serija mora biti najmanje 1.")
		@Max(value=100,message="Broj serija moze biti najvise 100.")
		Integer numSets,

		@Min(value=1,message="Broj ponavljanja mora biti najmanje 1.")
		@Max(value=1000,message="Broj ponavljanja moze biti najvise 1000.")
		Integer numRepetitions,

		@Min(value=1,message="Trajanje vjezbe mora biti najmanje 1 minut.")
		@Max(value=600,message="Trajanje vjezbe moze biti najvise 600 minuta.")
		Integer durationMinutes

		) {

	@AssertTrue(message="Vjezba mora imati ili broj serija i ponavljanja, ili trajanje u minutama.")
	public boolean isObim() {
		return durationMinutes == null
				? numSets != null && numRepetitions != null
				: numSets == null && numRepetitions == null;
	}
}
