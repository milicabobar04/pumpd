package org.etf.pumpd.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import org.etf.pumpd.entity.TierClanarine;

public interface TierClanarineRepository extends JpaRepository<TierClanarine, Integer> {

	/** Cjenovnik od najjeftinijeg tiera. */
	List<TierClanarine> findAllByOrderByCijenaAscIdAsc();
}
