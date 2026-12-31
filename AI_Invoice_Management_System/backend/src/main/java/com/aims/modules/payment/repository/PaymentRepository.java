package com.aims.modules.payment.repository;

import com.aims.modules.payment.entity.Payment;
import com.aims.modules.payment.entity.PaymentRecordStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID>, JpaSpecificationExecutor<Payment> {

    Optional<Payment> findByIdempotencyKey(String idempotencyKey);

    List<Payment> findByInvoiceIdOrderByPaymentDateDescCreatedAtDesc(UUID invoiceId);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.invoiceId = :invoiceId AND p.status = :status")
    BigDecimal sumAmountByInvoiceIdAndStatus(
            @Param("invoiceId") UUID invoiceId,
            @Param("status") PaymentRecordStatus status
    );
}
