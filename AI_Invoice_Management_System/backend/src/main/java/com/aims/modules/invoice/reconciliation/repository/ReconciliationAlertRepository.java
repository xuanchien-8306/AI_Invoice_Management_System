package com.aims.modules.invoice.reconciliation.repository;

import com.aims.modules.invoice.reconciliation.entity.ReconciliationAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ReconciliationAlertRepository
        extends JpaRepository<ReconciliationAlert, UUID>, JpaSpecificationExecutor<ReconciliationAlert> {

    List<ReconciliationAlert> findByInvoiceIdOrderByCreatedAtDesc(UUID invoiceId);

    @Query("SELECT COALESCE(MAX(a.runNo), 0) FROM ReconciliationAlert a WHERE a.invoiceId = :invoiceId")
    int findMaxRunNoByInvoiceId(@Param("invoiceId") UUID invoiceId);
}
