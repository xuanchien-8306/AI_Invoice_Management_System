package com.aims.modules.payment.dto;

import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.payment.entity.PaymentMethod;
import com.aims.modules.payment.entity.PaymentRecordStatus;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record CreatePaymentRequest(
            @NotNull(message = "Ngày thanh toán không được để trống")
            LocalDate paymentDate,

            @NotNull(message = "Số tiền thanh toán không được để trống")
            @DecimalMin(value = "0.01", message = "Số tiền thanh toán phải lớn hơn 0")
            BigDecimal amount,

            @NotNull(message = "Phương thức thanh toán không được để trống")
            PaymentMethod paymentMethod,

            UUID supplierBankAccountId,

            @Size(max = 100, message = "Số chứng từ / mã UNC tối đa 100 ký tự")
            String referenceNo,

            boolean confirmWarning
    ) {
    }

    public record VoidPaymentRequest(
            @NotBlank(message = "Lý do hủy thanh toán không được để trống")
            @Size(min = 10, max = 500, message = "Lý do hủy thanh toán phải có từ 10 đến 500 ký tự")
            String reason
    ) {
    }

    public record InvoicePaymentSummary(
            UUID invoiceId,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            BigDecimal remainingAmount,
            PaymentStatus paymentStatus,
            boolean overdue
    ) {
    }

    public record PaymentResponse(
            UUID paymentId,
            UUID invoiceId,
            String invoiceSeries,
            String invoiceNumber,
            String sellerName,
            LocalDate paymentDate,
            BigDecimal amount,
            PaymentMethod paymentMethod,
            UUID supplierBankAccountId,
            String bankAccountDisplay,
            String referenceNo,
            PaymentRecordStatus status,
            boolean warningAcknowledged,
            String voidReason,
            UUID voidedBy,
            String voidedByName,
            Instant voidedAt,
            String idempotencyKey,
            UUID createdBy,
            String createdByName,
            Instant createdAt,
            boolean idempotentReplay,
            InvoicePaymentSummary invoicePaymentSummary
    ) {
    }
}
