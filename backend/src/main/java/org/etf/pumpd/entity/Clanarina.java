package org.etf.pumpd.entity;

import java.time.LocalDate;

import jakarta.persistence.*;

/**
 * Članarina člana. Primarni ključ je id člana, pa član ima najviše jednu članarinu.
 * Mapiranje na ugovor: datumPocetka = paymentDate, datumIsteka = validUntil, cijena = price.
 * Cijena je ona iz trenutka uplate, pa je promjena cjenovnika (TierClanarine) ne mijenja.
 */
@Entity
@Table(name="clanarina")
public class Clanarina {

	@Id
	@Column( name="clan_nalog_idnalog")
	private Integer id;

	@Column( name="cijena", nullable=false)
	private Double cijena;

	@Column( name="datumPocetka", nullable=false)
	private LocalDate datumPocetka;

	@Column( name="datumIsteka", nullable=false)
	private LocalDate datumIsteka;

	/** Null za članarinu sa ručno unesenom cijenom. */
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn( name="tier_clanarine_idtier")
	private TierClanarine tier;

	@Column( name="studentska", nullable=false)
	private boolean studentska;

	protected Clanarina()
	{

	}

	public Clanarina(Integer idClana, Double cijena, LocalDate datumPocetka, LocalDate datumIsteka) {
		this.id = idClana;
		this.cijena = cijena;
		this.datumPocetka = datumPocetka;
		this.datumIsteka = datumIsteka;
	}
	/** Ručno unesena cijena: članarina više nije vezana za tier. */
	public void postavi(Double cijena, LocalDate datumPocetka,LocalDate datumIsteka)
	{
		this.cijena=cijena;
		this.datumPocetka=datumPocetka;
		this.datumIsteka=datumIsteka;
		this.tier=null;
		this.studentska=false;
	}
	/** Veže članarinu za tier i upisuje njegovu trenutnu cijenu. */
	public void postaviTier(TierClanarine tier, boolean studentska)
	{
		this.tier=tier;
		this.studentska=studentska;
		this.cijena=tier.cijenaZa(studentska);
	}
	/** Nova uplata: cijena se osvježava iz cjenovnika; bez tiera ostaje stara. */
	public LocalDate produzi(int brojMjeseci, LocalDate danas)
	{
		LocalDate osnova=jeAktivna(danas)? datumIsteka:danas;
		this.datumIsteka=osnova.plusMonths(brojMjeseci);
		this.datumPocetka=danas;
		if(tier!=null)
		{
			this.cijena=tier.cijenaZa(studentska);
		}
		return datumIsteka;
	}
	/** Članarina je aktivna dok datum isteka nije prošao (validUntil >= danas). */
	public boolean jeAktivna(LocalDate danas) {
		return !datumIsteka.isBefore(danas);
	}

	public Integer getId() {
		return id;
	}

	public Double getCijena() {
		return cijena;
	}

	public void setCijena(Double cijena) {
		this.cijena = cijena;
	}

	public TierClanarine getTier() {
		return tier;
	}

	public boolean isStudentska() {
		return studentska;
	}

	public LocalDate getDatumPocetka() {
		return datumPocetka;
	}

	public void setDatumPocetka(LocalDate datumPocetka) {
		this.datumPocetka = datumPocetka;
	}

	public LocalDate getDatumIsteka() {
		return datumIsteka;
	}

	public void setDatumIsteka(LocalDate datumIsteka) {
		this.datumIsteka = datumIsteka;
	}
}
