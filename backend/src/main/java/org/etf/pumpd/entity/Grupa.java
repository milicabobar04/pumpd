package org.etf.pumpd.entity;

import java.time.LocalDate;

import jakarta.persistence.*;

/**
 * Grupa grupnog treninga: program sa više sedmičnih termina (ima datum početka i kraja) ili
 * jednokratni trening sa jednim terminom (10.5, bez perioda). Naziv i kapacitet termina su
 * naziv i kapacitet grupe, a član se uvijek prijavljuje na cijelu grupu.
 * Članovi grupe su u tabeli clan_u_grupi (ClanUGrupi).
 */
@Entity
@Table(name="grupa")
public class Grupa {

	public Grupa(String naziv, Integer maxClanova, Trener trener) {
		super();
		this.naziv = naziv;
		this.maxClanova = maxClanova;
		this.trener = trener;
	}

	/** Program sa periodom; njegove sedmične termine čuva RasporedPrograma. */
	public Grupa(String naziv, Integer maxClanova, Trener trener, LocalDate datumPocetka, LocalDate datumKraja) {
		this(naziv, maxClanova, trener);
		this.datumPocetka = datumPocetka;
		this.datumKraja = datumKraja;
	}

	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="idgrupa")
	private Integer id;
	
	@Column(name="naziv",length=45)
	private String naziv;
	
	@Column(name="opis",length=500)
	private String opis;
	
	@Column(name="maxClanova")
	private Integer maxClanova;
	
	@ManyToOne(fetch=FetchType.LAZY)
	@JoinColumn(name="trener_nalog_idnalog")
	private Trener trener;
	
	@Column(name="datumPocetka")
	private LocalDate datumPocetka;
	
	@Column(name="datumKraja")
	private LocalDate datumKraja;

	protected Grupa()
	{

	}
	
	public void izmjeni(String naziv,Integer maxClanova)
	{
		this.naziv=naziv;
		this.maxClanova=maxClanova;
	}

	public void promijeniKraj(LocalDate datumKraja)
	{
		this.datumKraja=datumKraja;
	}

	/** Program ima period i sedmični raspored, a jednokratni trening (10.5) nema. */
	public boolean jeProgram()
	{
		return datumPocetka!=null;
	}

	public Integer getId() {
		return id;
	}

	public String getNaziv() {
		return naziv;
	}

	public String getOpis() {
		return opis;
	}

	public Integer getMaxClanova() {
		return maxClanova;
	}

	public LocalDate getDatumPocetka() {
		return datumPocetka;
	}

	public LocalDate getDatumKraja() {
		return datumKraja;
	}

	public Trener getTrener() {
		return trener;
	}
}
