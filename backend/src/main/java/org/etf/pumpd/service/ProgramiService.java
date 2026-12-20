package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.etf.pumpd.dto.ProgramDto;
import org.etf.pumpd.dto.TerminProgramaDto;
import org.etf.pumpd.entity.Grupa;
import org.etf.pumpd.entity.Nalog;
import org.etf.pumpd.entity.PrijavaNaProgram;
import org.etf.pumpd.entity.Termin;
import org.etf.pumpd.enums.StatusPrijave;
import org.etf.pumpd.enums.StatusPrijaveClana;
import org.etf.pumpd.repository.ClanUGrupiRepository;
import org.etf.pumpd.repository.GrupaRepository;
import org.etf.pumpd.repository.PrijavaNaProgramRepository;
import org.etf.pumpd.repository.RasporedProgramaRepository;
import org.etf.pumpd.repository.TerminRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pregled grupnih programa sa fiksnim sedmičnim terminima. */
@Service
public class ProgramiService {

	private final GrupaRepository grupaRepository;
	private final TerminRepository terminRepository;
	private final RasporedProgramaRepository rasporedRepository;
	private final ClanUGrupiRepository clanUGrupiRepository;
	private final PrijavaNaProgramRepository prijavaRepository;
	private final Clock clock;

	public ProgramiService(GrupaRepository grupaRepository, TerminRepository terminRepository,
			RasporedProgramaRepository rasporedRepository, ClanUGrupiRepository clanUGrupiRepository,
			PrijavaNaProgramRepository prijavaRepository, Clock clock) {
		this.grupaRepository = grupaRepository;
		this.terminRepository = terminRepository;
		this.rasporedRepository = rasporedRepository;
		this.clanUGrupiRepository = clanUGrupiRepository;
		this.prijavaRepository = prijavaRepository;
		this.clock = clock;
	}

	/**
	 * Programi koji imaju bar jedan termin koji nije počeo, prvo onaj sa najbližim terminom. Za člana
	 * (idClana != null) i status njegove prijave. Svaki podatak se čita jednim upitom za sve programe.
	 */
	@Transactional(readOnly = true)
	public List<ProgramDto> pregled(Integer idClana, Integer idTrenera) {
		List<Grupa> programi = grupaRepository.programi(idTrenera);
		List<Integer> idGrupa = programi.stream().map(Grupa::getId).toList();
		Map<Integer, Termin> sljedeci = terminRepository.sljedeciTermini(idGrupa, LocalDateTime.now(clock));
		if (sljedeci.isEmpty()) {
			return List.of();
		}
		Map<Integer, List<TerminProgramaDto>> rasporedi = rasporedRepository.zaGrupe(sljedeci.keySet()).stream()
				.collect(Collectors.groupingBy(r -> r.getGrupa().getId(), Collectors.mapping(
						r -> new TerminProgramaDto(r.getDan(), r.getPocetak(), r.getTrajanjeMinuta()), Collectors.toList())));
		Map<Integer, Long> brojClanova = clanUGrupiRepository.brojClanovaMapa(sljedeci.keySet());
		Map<Integer, StatusPrijave> prijave = idClana == null ? Map.of()
				: prijavaRepository.prijaveClana(idClana, sljedeci.keySet()).stream()
						.collect(Collectors.toMap(p -> p.getGrupa().getId(), PrijavaNaProgram::getStatus));

		return programi.stream()
				.filter(g -> sljedeci.containsKey(g.getId()))
				.map(g -> {
					Nalog trener = g.getTrener().getNalog();
					Termin termin = sljedeci.get(g.getId());
					return new ProgramDto(g.getId(), g.getNaziv(), g.getTrener().getId(),
							trener.getIme() + " " + trener.getPrezime(), g.getDatumPocetka(), g.getDatumKraja(),
							rasporedi.getOrDefault(g.getId(), List.of()), termin.getId(), termin.getVrijeme(),
							brojClanova.getOrDefault(g.getId(), 0L), g.getMaxClanova(),
							idClana == null ? null : StatusPrijaveClana.iz(prijave.get(g.getId())));
				})
				.sorted(Comparator.comparing(ProgramDto::nextSessionTime).thenComparing(ProgramDto::programId))
				.toList();
	}
}
