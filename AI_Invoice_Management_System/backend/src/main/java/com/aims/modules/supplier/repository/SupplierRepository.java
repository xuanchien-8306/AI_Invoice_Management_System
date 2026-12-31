package com.aims.modules.supplier.repository;

import com.aims.modules.supplier.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface SupplierRepository extends JpaRepository<Supplier, UUID>, JpaSpecificationExecutor<Supplier> {

    boolean existsByNormalizedTaxCode(String normalizedTaxCode);

    boolean existsByNormalizedTaxCodeAndIdNot(String normalizedTaxCode, UUID id);

    Optional<Supplier> findFirstByNormalizedTaxCode(String normalizedTaxCode);
}
