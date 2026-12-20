package org.etf.pumpd.repository;

import java.util.Collection;
import java.util.List;

import org.etf.pumpd.entity.RasporedPrograma;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RasporedProgramaRepository extends JpaRepository<RasporedPrograma, Integer> {

	@Query("SELECT r FROM RasporedPrograma r WHERE r.grupa.id IN :idGrupa ORDER BY r.dan, r.pocetak")
	List<RasporedPrograma> zaGrupe(@Param("idGrupa") Collection<Integer> idGrupa);

	@Modifying
	@Query("DELETE FROM RasporedPrograma r WHERE r.grupa.id = :idGrupe")
	int obrisiSveZaGrupu(@Param("idGrupe") Integer idGrupe);
}
