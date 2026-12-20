package org.etf.pumpd.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

import org.etf.pumpd.dto.ClanarinaClanaDto;
import org.etf.pumpd.dto.ClanarinaDto;
import org.etf.pumpd.dto.IzmjenaClanarineZahtjev;
import org.etf.pumpd.dto.PorukaDto;
import org.etf.pumpd.dto.ProduzenjeClanarineOdgovor;
import org.etf.pumpd.dto.ProduzenjeClanarineZahtjev;
import org.etf.pumpd.dto.TierClanarineDto;
import org.etf.pumpd.entity.Clan;
import org.etf.pumpd.entity.Clanarina;
import org.etf.pumpd.entity.TierClanarine;
import org.etf.pumpd.exception.ResursNijePronadjenException;
import org.etf.pumpd.repository.ClanRepository;
import org.etf.pumpd.repository.ClanarinaRepository;
import org.etf.pumpd.repository.TierClanarineRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClanarinaService {

	

	public ClanarinaService(ClanarinaRepository clanarinaRepository, ClanRepository clanRepository,
			TierClanarineRepository tierRepository, QRKodGenerator qrKodGenerator, Clock clock) {
		super();
		this.clanarinaRepository = clanarinaRepository;
		this.clanRepository = clanRepository;
		this.tierRepository = tierRepository;
		this.qrKodGenerator = qrKodGenerator;
		this.clock = clock;
	}

	private final ClanarinaRepository clanarinaRepository;
	private final ClanRepository clanRepository;
	private final TierClanarineRepository tierRepository;
	private final QRKodGenerator qrKodGenerator;
	private final Clock clock;
	
	/** Cjenovnik, od najjeftinijeg tiera. */
	@Transactional(readOnly=true)
	public List<TierClanarineDto> tierovi()
	{
		return tierRepository.findAllByOrderByCijenaAscIdAsc().stream()
				.map(t->new TierClanarineDto(t.getId(),t.getNaziv(),t.getCijena(),t.getCijenaStudentska()))
				.toList();
	}

	@Transactional(readOnly=true)
	public ClanarinaClanaDto mojaClanarina(Integer idClana)
	{
		Clan clan=ucitajAktivnogClana(idClana);
		Clanarina c=clanarinaRepository.findById(idClana).orElseThrow(()->new ResursNijePronadjenException("Nemate clanarinu."));
		return new ClanarinaClanaDto(c.getDatumPocetka(),c.getDatumIsteka(),c.getCijena(),c.jeAktivna(danas()),qrKodGenerator.kaoDataUrl(clan.getQrKod()),
				idTiera(c),nazivTiera(c),c.isStudentska());
	}
	
	@Transactional(readOnly=true)
	public ClanarinaDto clanarinaClana(Integer memberId)
	{
		ucitajAktivnogClana(memberId);
		Clanarina c=ucitajClanarinu(memberId);
		return new ClanarinaDto(c.getDatumPocetka(),c.getDatumIsteka(),c.getCijena(),c.jeAktivna(danas()),
				idTiera(c),nazivTiera(c),c.isStudentska());
	}
	
	@Transactional
	public PorukaDto postaviClanarinu(Integer memberId,IzmjenaClanarineZahtjev z)
	{
		ucitajAktivnogClana(memberId);
		if(z.validUntil().isBefore(z.paymentDate()))
		{
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Datum isteka ne moze biti prije datuma uplate.");
		}
		TierClanarine tier=z.tierId()==null?null:tierRepository.findById(z.tierId())
				.orElseThrow(()->new ResponseStatusException(HttpStatus.BAD_REQUEST,"Tier clanarine ne postoji."));
		Double cijena=tier==null?z.price():tier.cijenaZa(z.student());

		Clanarina clanarina=clanarinaRepository.findById(memberId).orElse(null);
		boolean nova=clanarina==null;
		if(nova)
		{
			clanarina=new Clanarina(memberId,cijena,z.paymentDate(),z.validUntil());
		}
		else
		{
			clanarina.postavi(cijena,z.paymentDate(),z.validUntil());
		}
		if(tier!=null)
		{
			clanarina.postaviTier(tier,z.student());
		}
		if(nova)
		{
			clanarinaRepository.save(clanarina);
		}
		
		return new PorukaDto("Clanarina je sacuvana.");
	}
	
	@Transactional
	public ProduzenjeClanarineOdgovor produziClanarinu(Integer memberId, ProduzenjeClanarineZahtjev z)
	{
		ucitajAktivnogClana(memberId);
		LocalDate noviIstek =ucitajClanarinu(memberId).produzi(z.numMonths(),danas());
		return new ProduzenjeClanarineOdgovor(noviIstek,"Clanarina je produzena.");
	}
	
	private Clan ucitajAktivnogClana(Integer memberId)
	{
		return clanRepository.pronadjiAktivnog(memberId).orElseThrow(()->new ResursNijePronadjenException("Clan ne postoji."));
	}
	
	private Clanarina ucitajClanarinu(Integer memberId)
	{
		return clanarinaRepository.findById(memberId).orElseThrow(()->new ResursNijePronadjenException("Clan nema clanarinu."));
	}
	
	private static Integer idTiera(Clanarina c)
	{
		return c.getTier()==null?null:c.getTier().getId();
	}

	private static String nazivTiera(Clanarina c)
	{
		return c.getTier()==null?null:c.getTier().getNaziv();
	}

	private LocalDate danas()
	{
		return LocalDate.now(clock);
	}
}
