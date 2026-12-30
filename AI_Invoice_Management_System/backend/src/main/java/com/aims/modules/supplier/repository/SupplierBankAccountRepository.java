package com.aims.modules.supplier.repository;

import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface SupplierBankAccountRepository extends JpaRepository<SupplierBankAccount, UUID> {

    List<SupplierBankAccount> findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(UUID supplierId);

    boolean existsBySupplierIdAndBankNameIgnoreCaseAndAccountNumber(UUID supplierId, String bankName, String accountNumber);

    boolean existsBySupplierIdAndBankNameIgnoreCaseAndAccountNumberAndIdNot(
            UUID supplierId, String bankName, String accountNumber, UUID id
    );

    long countBySupplierIdAndVerificationStatus(UUID supplierId, BankVerificationStatus status);

    @Modifying
    @Query("UPDATE SupplierBankAccount b SET b.defaultAccount = false WHERE b.supplier.id = :supplierId AND b.defaultAccount = true")
    int clearDefaultForSupplier(@Param("supplierId") UUID supplierId);
}
