package org.etf.pumpd.entity;

import java.time.DayOfWeek;
import java.time.LocalTime;

import jakarta.persistence.*;

/** Jedan sedmični termin programa (npr. ponedjeljak 18:00, 60 minuta). Po njemu se prave konkretni termini. */
@Entity
@Table(name = "raspored_programa")
public class RasporedPrograma {

	public RasporedPrograma(Grupa grupa, DayOfWeek dan, LocalTime pocetak, Integer trajanjeMinuta) {
		this.grupa = grupa;
		this.dan = dan.getValue();
		this.pocetak = pocetak;
		this.trajanjeMinuta = trajanjeMinuta;
	}

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "idraspored")
	private Integer id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "grupa_idgrupa")
	private Grupa grupa;

	/** 1 = ponedjeljak ... 7 = nedjelja */
	@Column(name = "dan", nullable = false)
	private Integer dan;

	@Column(name = "pocetak", nullable = false)
	private LocalTime pocetak;

	@Column(name = "trajanje", nullable = false)
	private Integer trajanjeMinuta;

	protected RasporedPrograma() {
	}

	public Grupa getGrupa() {
		return grupa;
	}

	public DayOfWeek getDan() {
		return DayOfWeek.of(dan);
	}

	public LocalTime getPocetak() {
		return pocetak;
	}

	public Integer getTrajanjeMinuta() {
		return trajanjeMinuta;
	}
}
