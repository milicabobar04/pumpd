package org.etf.pumpd.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import org.etf.pumpd.entity.*;
import org.etf.pumpd.enums.StatusProblema;

public interface ProblemRepository extends JpaRepository<Problem,Integer> {

	/**
	 * 4.2: najnoviji problemi prvi. Svaki filter je neobavezan (null = bez tog filtera), a granice
	 * perioda su uključene. Konverter prevodi enum u vrijednost iz baze (UNPROCESSED -> neobradjen).
	 */
	@Query("""
			SELECT p FROM Problem p
			WHERE (:status IS NULL OR p.status = :status)
			  AND (:pocetak IS NULL OR p.vrijeme >= :pocetak)
			  AND (:kraj IS NULL OR p.vrijeme <= :kraj)
			ORDER BY p.vrijeme DESC, p.id DESC
			""")
	List<Problem> pretraga(@Param("status") StatusProblema status, @Param("pocetak") LocalDateTime pocetak,
			@Param("kraj") LocalDateTime kraj);
}
