package org.etf.pumpd.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Stavka cjenovnika (npr. Standard): mjesečna klasična i studentska cijena. */
@Entity
@Table(name = "tier_clanarine")
public class TierClanarine {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "idtier")
	private Integer id;

	@Column(name = "naziv", nullable = false, length = 45)
	private String naziv;

	@Column(name = "cijena", nullable = false)
	private Double cijena;

	@Column(name = "cijenaStudentska", nullable = false)
	private Double cijenaStudentska;

	protected TierClanarine() {
	}

	public TierClanarine(Integer id, String naziv, Double cijena, Double cijenaStudentska) {
		this.id = id;
		this.naziv = naziv;
		this.cijena = cijena;
		this.cijenaStudentska = cijenaStudentska;
	}

	/** Novi tier (admin); id dodjeljuje baza. */
	public TierClanarine(String naziv, Double cijena, Double cijenaStudentska) {
		this(null, naziv, cijena, cijenaStudentska);
	}

	/**
	 * Admin mijenja naziv i cijene. Već uplaćene članarine se ne mijenjaju, jer svaka pamti cijenu
	 * iz trenutka uplate (clanarina.cijena); nova cijena važi za sljedeće uplate.
	 */
	public void izmijeni(String naziv, Double cijena, Double cijenaStudentska) {
		this.naziv = naziv;
		this.cijena = cijena;
		this.cijenaStudentska = cijenaStudentska;
	}

	public Double cijenaZa(boolean student) {
		return student ? cijenaStudentska : cijena;
	}

	public Integer getId() {
		return id;
	}

	public String getNaziv() {
		return naziv;
	}

	public Double getCijena() {
		return cijena;
	}

	public Double getCijenaStudentska() {
		return cijenaStudentska;
	}
}
