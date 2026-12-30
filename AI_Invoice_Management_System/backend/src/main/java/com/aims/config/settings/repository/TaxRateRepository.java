package com.aims.config.settings.repository;

import com.aims.config.settings.entity.TaxRate;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TaxRateRepository extends JpaRepository<TaxRate, String> {

    boolean existsByCodeIgnoreCase(String code);
}
