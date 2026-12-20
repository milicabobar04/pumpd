package org.etf.pumpd.entity;

import java.time.LocalDate;

import org.etf.pumpd.converter.StatusPrijaveConverter;
import org.etf.pumpd.enums.StatusPrijave;

import jakarta.persistence.*;

/**
 * Prijava člana na cijeli program, odnosno grupu (zahtjev iz 9.2, obrada u 10.12/10.13).
 * Član ima najviše jednu prijavu po grupi, a id je requestId iz ugovora.
 * Prihvaćena prijava (PRIJAVLJEN) uvijek ima i red u clan_u_grupi.
 */
@Entity
@Table(name="prijava_na_program")
public class PrijavaNaProgram {

	public PrijavaNaProgram(Clan clan, Grupa grupa, StatusPrijave status, LocalDate datumZahtjeva) {
		this.clan = clan;
		this.grupa = grupa;
		this.status = status;
		this.datumZahtjeva = datumZahtjeva;
	}

	@Id
	@GeneratedValue(strategy=GenerationType.IDENTITY)
	@Column(name="idprijava")
	private Integer id;

	@ManyToOne(fetch=FetchType.LAZY,optional=false)
	@JoinColumn(name="clan_nalog_idnalog")
	private Clan clan;

	@ManyToOne(fetch=FetchType.LAZY,optional=false)
	@JoinColumn(name="grupa_idgrupa")
	private Grupa grupa;

	@Convert(converter=StatusPrijaveConverter.class)
	@Column(name="status",nullable=false)
	private StatusPrijave status;

	@Column(name="datumZahtjeva")
	private LocalDate datumZahtjeva;

	protected PrijavaNaProgram() {
	}

	public void postaviStatus(StatusPrijave status) {
		this.status = status;
	}

	/** 9.2: novi zahtjev nakon odbijanja koristi isti red (isti requestId). */
	public void ponoviZahtjev(LocalDate datumZahtjeva) {
		this.status = StatusPrijave.NA_CEKANJU;
		this.datumZahtjeva = datumZahtjeva;
	}

	public Integer getId() {
		return id;
	}

	public Clan getClan() {
		return clan;
	}

	public Grupa getGrupa() {
		return grupa;
	}

	public StatusPrijave getStatus() {
		return status;
	}

	public LocalDate getDatumZahtjeva() {
		return datumZahtjeva;
	}
}
