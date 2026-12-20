package org.etf.pumpd.repository;

import java.util.List;
import java.util.Optional;

import org.etf.pumpd.entity.Grupa;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface GrupaRepository extends JpaRepository<Grupa,Integer> {

	/** Programi (grupe sa periodom) aktivnih trenera, opciono samo jednog trenera, sa nalogom trenera. */
	@Query("""
			SELECT g FROM Grupa g JOIN FETCH g.trener t JOIN FETCH t.nalog n
			WHERE g.datumPocetka IS NOT NULL AND n.aktivan = true AND (:idTrenera IS NULL OR t.id = :idTrenera)
			""")
	List<Grupa> programi(@Param("idTrenera") Integer idTrenera);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT g FROM Grupa g WHERE g.id = :id")
	Optional<Grupa> zakljucaj(@Param("id") Integer id);

}
