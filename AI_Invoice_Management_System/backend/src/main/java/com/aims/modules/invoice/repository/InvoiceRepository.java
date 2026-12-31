package com.aims.modules.invoice.repository;

import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.ProcessingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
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

    List<Invoice> findBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNotAndIdNot(
            String sellerTaxCode,
            String invoiceSeries,
            String invoiceNumber,
            ProcessingStatus excludedStatus,
            UUID excludedId
    );

    List<Invoice> findBySellerTaxCodeAndIssueDateAndProcessingStatusNotAndIdNot(
            String sellerTaxCode,
            LocalDate issueDate,
            ProcessingStatus excludedStatus,
            UUID excludedId
    );

    @Query("""
            SELECT AVG(i.totalAmount) FROM Invoice i
            WHERE i.supplierId = :supplierId
              AND i.id <> :excludedId
              AND i.processingStatus <> :excludedStatus
              AND i.totalAmount > 0
            """)
    BigDecimal findAverageTotalAmountBySupplierIdExcluding(
            @Param("supplierId") UUID supplierId,
            @Param("excludedId") UUID excludedId,
            @Param("excludedStatus") ProcessingStatus excludedStatus
    );

    long countBySupplierIdAndIdNotAndProcessingStatusNotAndTotalAmountGreaterThan(
            UUID supplierId,
            UUID excludedId,
            ProcessingStatus excludedStatus,
            BigDecimal minAmount
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.id = :id")
    Optional<Invoice> findByIdForUpdate(@Param("id") UUID id);
}
