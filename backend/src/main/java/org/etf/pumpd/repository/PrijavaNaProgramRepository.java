package org.etf.pumpd.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.etf.pumpd.entity.PrijavaNaProgram;
import org.etf.pumpd.enums.StatusPrijave;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PrijavaNaProgramRepository extends JpaRepository<PrijavaNaProgram, Integer> {

	@Query("SELECT p FROM PrijavaNaProgram p WHERE p.grupa.id = :idGrupe AND p.clan.id = :idClana")
	Optional<PrijavaNaProgram> prijavaClana(@Param("idGrupe") Integer idGrupe, @Param("idClana") Integer idClana);

	/** 9.1: prijave jednog člana na date grupe (jednim upitom). Grupa bez prijave nema red. */
	@Query("SELECT p FROM PrijavaNaProgram p WHERE p.clan.id = :idClana AND p.grupa.id IN :idGrupa")
	List<PrijavaNaProgram> prijaveClana(@Param("idClana") Integer idClana, @Param("idGrupa") Collection<Integer> idGrupa);

	/** Id-jevi članova čija prijava na grupu ima dati status (10.7). */
	@Query("SELECT p.clan.id FROM PrijavaNaProgram p WHERE p.grupa.id = :idGrupe AND p.status = :status")
	List<Integer> idClanova(@Param("idGrupe") Integer idGrupe, @Param("status") StatusPrijave status);

	@Modifying
	@Query("DELETE FROM PrijavaNaProgram p WHERE p.grupa.id = :idGrupe")
	int obrisiSveZaGrupu(@Param("idGrupe") Integer idGrupe);

	/**
	 * 10.12: zahtjevi sa datim statusom za grupe trenera, bez obrisanih članova, opciono samo za grupu
	 * kojoj pripada dati termin. Grupa, član i nalog se učitavaju istim upitom.
	 */
	@Query("""
			SELECT p FROM PrijavaNaProgram p
			JOIN FETCH p.grupa g JOIN FETCH p.clan c JOIN FETCH c.nalog n
			WHERE g.trener.id = :idTrenera AND p.status = :status AND n.aktivan = true
			  AND (:idTermina IS NULL OR g.id = (SELECT t.grupa.id FROM Termin t WHERE t.id = :idTermina))
			ORDER BY p.datumZahtjeva, p.id
			""")
	List<PrijavaNaProgram> zahtjeviZaTrenera(@Param("idTrenera") Integer idTrenera,
			@Param("status") StatusPrijave status, @Param("idTermina") Integer idTermina);

	/** 10.13: trenutni status zahtjeva iz baze (ne iz keša sesije), nakon zaključavanja grupe. */
	@Query("SELECT p.status FROM PrijavaNaProgram p WHERE p.id = :idZahtjeva")
	Optional<StatusPrijave> statusZahtjeva(@Param("idZahtjeva") Integer idZahtjeva);
}
