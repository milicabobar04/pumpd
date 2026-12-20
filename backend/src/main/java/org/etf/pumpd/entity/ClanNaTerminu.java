package org.etf.pumpd.entity;

import org.etf.pumpd.converter.StatusPrijaveConverter;
import org.etf.pumpd.enums.*;

import jakarta.persistence.*;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;

/**
 * Prihvaćen član na jednom terminu (status PRIJAVLJEN ili PRISUTAN), izvor za istoriju treninga (2.4).
 * Zahtjev se šalje za cijelu grupu (PrijavaNaProgram), a ovi redovi nastaju kad ga trener prihvati.
 */
@Entity
@Table(name="clan_na_terminu")
public class ClanNaTerminu {

	public ClanNaTerminu(Clan clan, Termin termin, StatusPrijave status) {
		super();
		this.id = new ClanNaTerminuId(termin.getId(),clan.getNalog().getId());
		this.clan = clan;
		this.termin = termin;
		this.status = status;
	}

	@EmbeddedId
	private ClanNaTerminuId id;
	
	@MapsId("clanId")
	@ManyToOne(fetch=FetchType.LAZY,optional=false)
	@JoinColumn(name="clan_nalog_idnalog")
	private Clan clan;
	
	@MapsId("terminId")
	@ManyToOne(fetch=FetchType.LAZY,optional=false)
	@JoinColumn(name="termin_idtermin")
	private Termin termin;
	
	@Convert(converter=StatusPrijaveConverter.class)
	@Column(name="status",nullable=false)
	private StatusPrijave status;
	
	protected ClanNaTerminu()
	{
		
	}

	public ClanNaTerminuId getId() {
		return id;
	}

	public Clan getClan() {
		return clan;
	}

	public Termin getTermin() {
		return termin;
	}

	public StatusPrijave getStatus() {
		return status;
	}
}
