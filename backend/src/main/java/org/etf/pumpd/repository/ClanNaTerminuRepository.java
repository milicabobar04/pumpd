package org.etf.pumpd.repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.etf.pumpd.entity.ClanNaTerminu;
import org.etf.pumpd.entity.ClanNaTerminuId;
import org.etf.pumpd.enums.StatusPrijave;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClanNaTerminuRepository extends JpaRepository<ClanNaTerminu,ClanNaTerminuId>{

	@Modifying
	@Query("DELETE FROM ClanNaTerminu p WHERE p.termin.id = :idTermina")
	int obrisiSveZaTermin(@Param("idTermina") Integer idTermina);

	/** Član postaje učesnik svih termina grupe koji još nisu počeli (10.10, 10.13), jednom naredbom. */
	@Modifying(flushAutomatically = true)
	@Query(nativeQuery = true, value = """
			INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status)
			SELECT t.idtermin, :idClana, 'prijavljen' FROM termin t
			WHERE t.grupa_idgrupa = :idGrupe AND t.Vrijeme > :sada
			""")
	int upisiNaBuduce(@Param("idGrupe") Integer idGrupe, @Param("idClana") Integer idClana,
			@Param("sada") LocalDateTime sada);

	@Modifying
	@Query("DELETE FROM ClanNaTerminu p WHERE p.id.terminId IN :idTermina")
	int obrisiSveZaTermine(@Param("idTermina") Collection<Integer> idTermina);

	/** Produžen program: svi članovi grupe postaju učesnici novih termina (već upisani se preskaču). */
	@Modifying(flushAutomatically = true)
	@Query(nativeQuery = true, value = """
			INSERT INTO clan_na_terminu (termin_idtermin, clan_nalog_idnalog, status)
			SELECT t.idtermin, cg.clan_nalog_idnalog, 'prijavljen'
			FROM termin t JOIN clan_u_grupi cg ON cg.grupa_idgrupa = t.grupa_idgrupa
			WHERE t.grupa_idgrupa = :idGrupe AND t.Vrijeme > :sada
			  AND NOT EXISTS (SELECT 1 FROM clan_na_terminu x
			                  WHERE x.termin_idtermin = t.idtermin AND x.clan_nalog_idnalog = cg.clan_nalog_idnalog)
			""")
	int upisiClanoveNaBuduce(@Param("idGrupe") Integer idGrupe, @Param("sada") LocalDateTime sada);

	/** Član više nije u grupi (9.3, 10.11): gubi buduće termine, a prošli ostaju u istoriji (2.4). */
	@Modifying(flushAutomatically = true)
	@Query("""
			DELETE FROM ClanNaTerminu p WHERE p.id.clanId = :idClana AND p.id.terminId IN
			  (SELECT t.id FROM Termin t WHERE t.grupa.id = :idGrupe AND t.vrijeme > :sada)
			""")
	int obrisiBuduce(@Param("idGrupe") Integer idGrupe, @Param("idClana") Integer idClana,
			@Param("sada") LocalDateTime sada);

	/**
	 * 2.4: prijave člana sa datim statusima na termine koji su počeli prije "sada" (servis zadržava
	 * samo završene). Termini obrisanih trenera ostaju, jer je to istorija člana. Trener i njegov nalog
	 * (ime u istoriji) se učitavaju istim upitom, a ne jednim upitom po terminu.
	 */
	@Query("""
			SELECT p FROM ClanNaTerminu p JOIN FETCH p.termin t JOIN FETCH t.grupa
			JOIN FETCH t.trener tr JOIN FETCH tr.nalog
			WHERE p.id.clanId = :idClana AND p.status IN :statusi AND t.vrijeme < :sada
			""")
	List<ClanNaTerminu> zapocetiTerminiClana(@Param("idClana") Integer idClana,
			@Param("statusi") Collection<StatusPrijave> statusi, @Param("sada") LocalDateTime sada);
}
