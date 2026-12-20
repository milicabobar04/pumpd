package org.etf.pumpd.enums;

/**
 * Stanje prijave (vidi V13 migraciju).
 * Prijava na program (prijava_na_program): NA_CEKANJU = član je poslao zahtjev (9.2),
 * PRIJAVLJEN = trener ga je prihvatio ili dodao u grupu, ODBIJEN = trener je odbio zahtjev.
 * Učešće na terminu (clan_na_terminu): PRIJAVLJEN, ili PRISUTAN = bio je na treningu.
 */
public enum StatusPrijave {

	PRIJAVLJEN("prijavljen"),
	PRISUTAN("prisutan"),
	NA_CEKANJU("na_cekanju"),
	ODBIJEN("odbijen");
	
	private StatusPrijave(String dbVrijednost) {
		this.dbVrijednost = dbVrijednost;
	}

	private final String dbVrijednost;
	
	public boolean jePrihvacen()
	{
		return this==PRIJAVLJEN || this==PRISUTAN;
	}
	
	
	public static StatusPrijave izBaze(String dbVrijednost)
	{
		for(StatusPrijave status: values())
		{
			if(status.dbVrijednost.equals(dbVrijednost))
			{
				return status;
			}
		}
		throw new IllegalArgumentException("Nepoznat status prijave u bazi: "+dbVrijednost);
	}

	public String getDbVrijednost() {
		return dbVrijednost;
	}
}
