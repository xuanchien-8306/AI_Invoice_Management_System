package com.aims.modules.invoice.repository;

import com.aims.modules.invoice.entity.InvoiceTaxSummary;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InvoiceTaxSummaryRepository extends JpaRepository<InvoiceTaxSummary, UUID> {

    List<InvoiceTaxSummary> findByInvoiceIdOrderByTaxRateCodeAsc(UUID invoiceId);

    void deleteByInvoiceId(UUID invoiceId);
}
