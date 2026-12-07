package com.swiftdrop.admin.repository;

import com.swiftdrop.admin.entity.PricingRate;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PricingRateRepository
        extends JpaRepository<PricingRate, UUID> {

    List<PricingRate> findByZoneId(UUID zoneId);

    @Query("""
            SELECT p
            FROM PricingRate p
            JOIN FETCH p.zone z
            WHERE z.id = :zoneId
              AND z.active = true
              AND p.active = true
              AND p.minWeight <= :weightKg
              AND p.maxWeight >= :weightKg
            ORDER BY p.minWeight ASC
            """)
    List<PricingRate> findMatchingActiveRates(
            @Param("zoneId") UUID zoneId,
            @Param("weightKg") BigDecimal weightKg
    );

    boolean existsByZone_IdAndMinWeightLessThanAndMaxWeightGreaterThan(
            UUID zoneId,
            BigDecimal maxWeight,
            BigDecimal minWeight
    );

    boolean existsByZone_IdAndMinWeightLessThanAndMaxWeightGreaterThanAndIdNot(
            UUID zoneId,
            BigDecimal maxWeight,
            BigDecimal minWeight,
            UUID excludeId
    );

    Optional<PricingRate> findFirstByZone_IdAndActiveTrueAndMinWeightLessThanEqualAndMaxWeightGreaterThanEqual(
            UUID zoneId,
            BigDecimal minWeight,
            BigDecimal maxWeight
    );

}
