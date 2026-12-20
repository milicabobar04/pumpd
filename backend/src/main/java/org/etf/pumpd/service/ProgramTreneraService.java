package org.etf.pumpd.service;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.etf.pumpd.dto.IzmjenaProgramaZahtjev;
import org.etf.pumpd.dto.KreiranjeProgramaOdgovor;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.ProgramZahtjev;
import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.RasporedPrograma;
import org.etf.pumpd.entity.Termin;
import org.etf.pumpd.entity.Trener;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.exception.KonfliktException;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.ClanNaTerminuRepository;
import org.etf.pumpd.repository.ClanUGrupiRepository;
import org.etf.pumpd.repository.GrupaRepository;
import org.etf.pumpd.repository.PrijavaNaProgramRepository;
import org.etf.pumpd.repository.RasporedProgramaRepository;
import org.etf.pumpd.repository.TerminRepository;
import org.etf.pumpd.repository.TrenerRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Trenerovi programi: fiksni sedmični termini u datom periodu. Svi termini se prave odmah kao obični
 * redovi u tabeli termin, pa raspored, kalendar i istorija rade isto kao za jednokratni trening.
 *
 * Trener se zaključava pri pravljenju i izmjeni (isti termini ne mogu nastati dvaput), a grupa kao i pri
 * prijavi, prihvatanju i odjavi; READ_COMMITTED da se poslije čekanja vidi svježe stanje.
 */
@Service
public class ProgramTreneraService {

	static final int NAJVISE_MJESECI = 6;
	private static final DateTimeFormatter FORMAT_DATUMA = DateTimeFormatter.ofPattern("dd.MM.yyyy.");
	private static final DateTimeFormatter FORMAT_VREMENA = DateTimeFormatter.ofPattern("dd.MM.yyyy. 'u' HH:mm");

	private final TrenerRepository trenerRepository;
	private final GrupaRepository grupaRepository;
	private final TerminRepository terminRepository;
	private final RasporedProgramaRepository rasporedRepository;
	private final ClanUGrupiRepository clanUGrupiRepository;
	private final ClanNaTerminuRepository clanNaTerminuRepository;
	private final PrijavaNaProgramRepository prijavaRepository;
	private final ObavjestenjeService obavjestenjeService;
	private final Clock clock;

	public ProgramTreneraService(TrenerRepository trenerRepository, GrupaRepository grupaRepository,
			TerminRepository terminRepository, RasporedProgramaRepository rasporedRepository,
			ClanUGrupiRepository clanUGrupiRepository, ClanNaTerminuRepository clanNaTerminuRepository,
			PrijavaNaProgramRepository prijavaRepository, ObavjestenjeService obavjestenjeService, Clock clock) {
		this.trenerRepository = trenerRepository;
		this.grupaRepository = grupaRepository;
		this.terminRepository = terminRepository;
		this.rasporedRepository = rasporedRepository;
		this.clanUGrupiRepository = clanUGrupiRepository;
		this.clanNaTerminuRepository = clanNaTerminuRepository;
		this.prijavaRepository = prijavaRepository;
		this.obavjestenjeService = obavjestenjeService;
		this.clock = clock;
	}

	/** Sedmični termin, isti oblik za zahtjev i za raspored iz baze. */
	private record Sedmicni(DayOfWeek dan, LocalTime pocetak, int trajanje) {
	}

	@Transactional(isolation = Isolation.READ_COMMITTED)
	public KreiranjeProgramaOdgovor kreiraj(Integer idTrenera, ProgramZahtjev zahtjev) {
		LocalDateTime sada = LocalDateTime.now(clock);
		if (zahtjev.startDate().isBefore(sada.toLocalDate())) {
			throw neispravno("Program ne moze poceti u proslosti.");
		}
		provjeriKraj(zahtjev.endDate(), zahtjev.startDate(), zahtjev.startDate());
		List<Sedmicni> raspored = zahtjev.schedule().stream()
				.map(t -> new Sedmicni(t.dayOfWeek(), t.startTime(), t.durationMinutes())).toList();
		provjeriRaspored(raspored);

		Trener trener = trenerRepository.zakljucaj(idTrenera).orElseThrow();
		Grupa grupa = new Grupa(zahtjev.name().trim(), zahtjev.maxMembers(), trener, zahtjev.startDate(),
				zahtjev.endDate());
		List<Termin> termini = termini(grupa, trener, raspored, zahtjev.startDate(), zahtjev.endDate(), sada);
		if (termini.isEmpty()) {
			throw neispravno("U periodu programa nema nijednog termina.");
		}
		provjeriPreklapanje(idTrenera, termini);

		grupaRepository.save(grupa);
		rasporedRepository.saveAll(raspored.stream()
				.map(r -> new RasporedPrograma(grupa, r.dan(), r.pocetak(), r.trajanje())).toList());
		terminRepository.saveAll(termini);
		return new KreiranjeProgramaOdgovor(grupa.getId(), termini.size(), "Program je dodat.");
	}

	/**
	 * Naziv, kapacitet i datum kraja. Kasniji kraj pravi nove termine i upisuje postojeće članove na njih, a
	 * raniji briše buduće termine poslije tog datuma. Članovi o promjeni kraja dobijaju jedno obavještenje.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto izmijeni(Integer idTrenera, Integer idPrograma, IzmjenaProgramaZahtjev zahtjev) {
		Trener trener = trenerRepository.zakljucaj(idTrenera).orElseThrow();
		Grupa grupa = zakljucajSvoj(idTrenera, idPrograma);
		LocalDateTime sada = LocalDateTime.now(clock);
		List<Termin> buduci = buduciTermini(grupa, sada);
		long brojClanova = clanUGrupiRepository.brojClanova(idPrograma);
		if (zahtjev.maxMembers() < brojClanova) {
			throw new KonfliktException("Kapacitet ne moze biti manji od broja prijavljenih clanova ("
					+ brojClanova + ").");
		}

		LocalDate stariKraj = grupa.getDatumKraja();
		LocalDate noviKraj = zahtjev.endDate();
		String obavjestenje = null;
		if (!noviKraj.equals(stariKraj)) {
			LocalDate danas = sada.toLocalDate();
			provjeriKraj(noviKraj, grupa.getDatumPocetka(),
					grupa.getDatumPocetka().isAfter(danas) ? grupa.getDatumPocetka() : danas);
			if (noviKraj.isAfter(stariKraj)) {
				produzi(grupa, trener, stariKraj.plusDays(1), noviKraj, sada);
				obavjestenje = " je produzen do ";
			} else {
				skrati(buduci, noviKraj);
				obavjestenje = " je skracen i traje do ";
			}
		}
		grupa.izmjeni(zahtjev.name().trim(), zahtjev.maxMembers());
		grupa.promijeniKraj(noviKraj);
		if (obavjestenje != null) {
			obavijesti(idTrenera, clanUGrupiRepository.idClanova(idPrograma),
					"Program \"" + grupa.getNaziv() + "\"" + obavjestenje + FORMAT_DATUMA.format(noviKraj));
		}
		return new PorukaDto("Program je izmijenjen.");
	}

	/**
	 * Ukidanje: brišu se budući termini, a članovi i oni čiji zahtjev čeka dobijaju obavještenje. Ako je
	 * neki termin već održan, program ostaje sa prošlim terminima zbog istorije članova; inače se briše sve.
	 */
	@Transactional(isolation = Isolation.READ_COMMITTED)
	public PorukaDto ukini(Integer idTrenera, Integer idPrograma) {
		Grupa grupa = zakljucajSvoj(idTrenera, idPrograma);
		LocalDateTime sada = LocalDateTime.now(clock);
		List<Termin> buduci = buduciTermini(grupa, sada);

		Set<Integer> primaoci = new LinkedHashSet<>(clanUGrupiRepository.idClanova(idPrograma));
		primaoci.addAll(prijavaRepository.idClanova(idPrograma, StatusPrijave.NA_CEKANJU));
		obavijesti(idTrenera, primaoci, "Program \"" + grupa.getNaziv() + "\" je ukinut.");

		obrisiTermine(buduci);
		if (terminRepository.existsByGrupaId(idPrograma)) {
			LocalDate danas = sada.toLocalDate();
			if (danas.isBefore(grupa.getDatumKraja()) && !danas.isBefore(grupa.getDatumPocetka())) {
				grupa.promijeniKraj(danas);
			}
		} else {
			rasporedRepository.obrisiSveZaGrupu(idPrograma);
			prijavaRepository.obrisiSveZaGrupu(idPrograma);
			clanUGrupiRepository.obrisiSveIzGrupe(idPrograma);
			grupaRepository.delete(grupa);
		}
		return new PorukaDto("Program je ukinut.");
	}

	// ------------------------------------------------------------ pomoćne metode

	private void produzi(Grupa grupa, Trener trener, LocalDate od, LocalDate doDatuma, LocalDateTime sada) {
		List<Sedmicni> raspored = rasporedRepository.zaGrupe(List.of(grupa.getId())).stream()
				.map(r -> new Sedmicni(r.getDan(), r.getPocetak(), r.getTrajanjeMinuta())).toList();
		List<Termin> novi = termini(grupa, trener, raspored, od, doDatuma, sada);
		provjeriPreklapanje(trener.getId(), novi);
		terminRepository.saveAll(novi);
		clanNaTerminuRepository.upisiClanoveNaBuduce(grupa.getId(), sada);
	}

	private void skrati(List<Termin> buduci, LocalDate noviKraj) {
		List<Termin> visak = buduci.stream().filter(t -> t.getVrijeme().toLocalDate().isAfter(noviKraj)).toList();
		if (visak.size() == buduci.size()) {
			throw new KonfliktException("Do tog datuma nema vise termina. Umjesto skracivanja ukinite program.");
		}
		obrisiTermine(visak);
	}

	private void obrisiTermine(List<Termin> termini) {
		if (!termini.isEmpty()) {
			clanNaTerminuRepository.obrisiSveZaTermine(termini.stream().map(Termin::getId).toList());
			terminRepository.deleteAll(termini);
		}
	}

	/** Grupa se prvi put čita već zaključana, pa su njen period i kapacitet svježi. */
	private Grupa zakljucajSvoj(Integer idTrenera, Integer idPrograma) {
		Grupa grupa = grupaRepository.zakljucaj(idPrograma).filter(Grupa::jeProgram)
				.orElseThrow(() -> new ResursNijePronadjenException("Program ne postoji."));
		if (!grupa.getTrener().getId().equals(idTrenera)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nemate pristup ovom programu.");
		}
		return grupa;
	}

	private List<Termin> buduciTermini(Grupa grupa, LocalDateTime sada) {
		List<Termin> buduci = terminRepository.buduciTermini(grupa.getId(), sada);
		if (buduci.isEmpty()) {
			throw new KonfliktException("Program je zavrsen.");
		}
		return buduci;
	}

	/** Svi termini rasporeda od "od" do "doDatuma" (uključivo), po vremenu, bez onih čije je vrijeme već prošlo. */
	private static List<Termin> termini(Grupa grupa, Trener trener, List<Sedmicni> raspored, LocalDate od,
			LocalDate doDatuma, LocalDateTime sada) {
		List<Termin> termini = new ArrayList<>();
		for (LocalDate dan = od; !dan.isAfter(doDatuma); dan = dan.plusDays(1)) {
			for (Sedmicni s : raspored) {
				LocalDateTime pocetak = dan.atTime(s.pocetak());
				if (s.dan() == dan.getDayOfWeek() && pocetak.isAfter(sada)) {
					termini.add(new Termin(pocetak, s.trajanje(), trener, grupa));
				}
			}
		}
		return termini;
	}

	private static void provjeriKraj(LocalDate kraj, LocalDate pocetak, LocalDate racunaSeOd) {
		if (kraj.isBefore(pocetak)) {
			throw neispravno("Datum kraja ne moze biti prije datuma pocetka.");
		}
		if (kraj.isAfter(racunaSeOd.plusMonths(NAJVISE_MJESECI))) {
			throw neispravno("Program moze trajati najvise " + NAJVISE_MJESECI + " mjeseci unaprijed.");
		}
	}

	/** Sedmični termini se ne smiju preklapati međusobno, ni preko ponoći sa nedjelje na ponedjeljak. */
	private static void provjeriRaspored(List<Sedmicni> raspored) {
		for (int i = 0; i < raspored.size(); i++) {
			for (int j = i + 1; j < raspored.size(); j++) {
				Sedmicni prvi = raspored.get(i);
				Sedmicni drugi = raspored.get(j);
				if (minutaDo(prvi, drugi) < prvi.trajanje() || minutaDo(drugi, prvi) < drugi.trajanje()) {
					throw neispravno("Sedmicni termini programa se medjusobno preklapaju.");
				}
			}
		}
	}

	/** Koliko minuta poslije početka prvog termina počinje drugi, računajući ukrug kroz sedmicu. */
	private static long minutaDo(Sedmicni prvi, Sedmicni drugi) {
		long razlika = Duration.ofDays(drugi.dan().getValue() - prvi.dan().getValue())
				.plus(Duration.between(prvi.pocetak(), drugi.pocetak())).toMinutes();
		return Math.floorMod(razlika, Duration.ofDays(7).toMinutes());
	}

	/** Ako se ijedan termin preklapa sa postojećim terminom trenera, ne pravi se nijedan. */
	private void provjeriPreklapanje(Integer idTrenera, List<Termin> novi) {
		if (novi.isEmpty()) {
			return;
		}
		List<Termin> postojeci = terminRepository.terminiTreneraIzmedju(idTrenera,
				novi.get(0).getVrijeme().minusDays(1), novi.get(novi.size() - 1).getVrijeme().plusDays(1));
		for (Termin termin : novi) {
			for (Termin postoji : postojeci) {
				if (postoji.preklapaSe(termin.getVrijeme(), termin.getTrajanjeMinuta())) {
					throw new KonfliktException("Termin " + FORMAT_VREMENA.format(termin.getVrijeme())
							+ " se preklapa sa terminom \"" + postoji.getGrupa().getNaziv() + "\" ("
							+ FORMAT_VREMENA.format(postoji.getVrijeme()) + ").");
				}
			}
		}
	}

	private void obavijesti(Integer idTrenera, Collection<Integer> primaoci, String sadrzaj) {
		for (Integer idClana : primaoci) {
			obavjestenjeService.posalji(idClana, idTrenera, sadrzaj);
		}
	}

	private static ResponseStatusException neispravno(String poruka) {
		return new ResponseStatusException(HttpStatus.BAD_REQUEST, poruka);
	}
}
