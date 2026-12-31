package org.etf.pumpd.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import org.etf.pumpd.entity.TierClanarine;

public interface TierClanarineRepository extends JpaRepository<TierClanarine, Integer> {

	/** Cjenovnik od najjeftinijeg tiera. */
	List<TierClanarine> findAllByOrderByCijenaAscIdAsc();

	/** Da li već postoji tier sa tim nazivom (bez obzira na velika i mala slova), osim datog tiera. */
	@Query("""
			SELECT COUNT(t) > 0 FROM TierClanarine t
			WHERE LOWER(t.naziv) = LOWER(:naziv) AND (:osimId IS NULL OR t.id <> :osimId)
			""")
	boolean nazivZauzet(@Param("naziv") String naziv, @Param("osimId") Integer osimId);

	/** Broj članarina koje koriste tier (tier koji se koristi ne može se obrisati). */
	@Query("SELECT COUNT(c) FROM Clanarina c WHERE c.tier.id = :idTiera")
	long brojClanarina(@Param("idTiera") Integer idTiera);
}
