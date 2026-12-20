package org.etf.pumpd.enums;

/**
 * enrollmentStatus iz ugovora (9.1): odnos prijavljenog člana i programa, za dugme
 * „Pošalji zahtjev / Čeka / Prijavljen / Odbijen“. Nema reda u prijava_na_program = NONE.
 */
public enum StatusPrijaveClana {


	NONE,
	PENDING,
	ACCEPTED,
	REJECTED;
	
	public static StatusPrijaveClana iz(StatusPrijave statusUBazi) {
		if(statusUBazi==null)
		{	
			return NONE;
		}
		return switch(statusUBazi)
		{
			case NA_CEKANJU->PENDING;
			case PRIJAVLJEN,PRISUTAN->ACCEPTED;
			case ODBIJEN->REJECTED;
		
		};
	}

	
	
	
}
