package com.aims.modules.invoice.repository;

import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.ProcessingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID>, JpaSpecificationExecutor<Invoice> {

    boolean existsBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNot(
            String sellerTaxCode,
            String invoiceSeries,
            String invoiceNumber,
            ProcessingStatus excludedStatus
    );

    boolean existsBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNotAndIdNot(
            String sellerTaxCode,
            String invoiceSeries,
            String invoiceNumber,
            ProcessingStatus excludedStatus,
            UUID excludedId
    );
}
