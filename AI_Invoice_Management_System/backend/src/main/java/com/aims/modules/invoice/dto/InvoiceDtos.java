package com.aims.modules.invoice.dto;

import com.aims.modules.file.dto.FileDtos.InvoiceFileResponse;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.InvoiceItem;
import com.aims.modules.invoice.entity.InvoiceRevision;
import com.aims.modules.invoice.entity.InvoiceTaxSummary;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

public final class InvoiceDtos {

    private InvoiceDtos() {
    }

    public record InvoiceItemRequest(
            @NotBlank(message = "Tên hàng hóa/dịch vụ không được để trống")
            String itemName,

            @Size(max = 50, message = "Đơn vị tính tối đa 50 ký tự")
            String unit,

            @DecimalMin(value = "0.0001", message = "Số lượng phải lớn hơn 0")
            BigDecimal quantity,

            @DecimalMin(value = "0.00", message = "Đơn giá không được âm")
            BigDecimal unitPrice,

            @DecimalMin(value = "0.00", message = "Chiết khấu dòng không được âm")
            BigDecimal discountAmount,

            BigDecimal lineSubtotal,

            @NotBlank(message = "Mã thuế suất dòng hàng không được để trống")
            String taxRateCode
    ) {
    }

    public record SaveInvoiceRequest(
            UUID supplierId,
            UUID expenseCategoryId,
            InvoiceType invoiceType,
            UUID referenceInvoiceId,

            @Size(max = 30, message = "Ký hiệu hóa đơn tối đa 30 ký tự")
            String invoiceSeries,

            @Size(max = 20, message = "Số hóa đơn tối đa 20 ký tự")
            String invoiceNumber,

            @Size(max = 100)
            String taxAuthorityCode,

            @Size(max = 100)
            String lookupCode,

            LocalDate issueDate,
            LocalDate dueDate,

            @Size(max = 255)
            String sellerNameRaw,

            @Size(max = 20)
            String sellerTaxCode,

            String sellerAddressRaw,

            @Size(max = 50)
            String sellerBankAccountRaw,

            @Size(max = 255)
            String buyerNameRaw,

            @Size(max = 20)
            String buyerTaxCode,

            @DecimalMin(value = "0.00", message = "Chiết khấu toàn đơn không được âm")
            BigDecimal invoiceDiscountAmount,

            @DecimalMin(value = "0.00", message = "Phí khác không được âm")
            BigDecimal otherFeesAmount,

            String amountInWords,
            String notes,
            Long version,

            @Valid
            List<InvoiceItemRequest> items
    ) {
    }

    public record VoidInvoiceRequest(
            @NotBlank(message = "Lý do hủy hóa đơn không được để trống")
            @Size(min = 10, message = "Lý do hủy hóa đơn phải tối thiểu 10 ký tự")
            String reason
    ) {
    }

    public record InvoiceItemResponse(
            UUID id,
            int lineNo,
            String itemName,
            String unit,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal discountAmount,
            BigDecimal lineSubtotal,
            String taxRateCode,
            BigDecimal vatAmount,
            BigDecimal lineTotal
    ) {
        public static InvoiceItemResponse from(InvoiceItem item) {
            return new InvoiceItemResponse(
                    item.getId(),
                    item.getLineNo(),
                    item.getItemName(),
                    item.getUnit(),
                    item.getQuantity(),
                    item.getUnitPrice(),
                    item.getDiscountAmount(),
                    item.getLineSubtotal(),
                    item.getTaxRateCode(),
                    item.getVatAmount(),
                    item.getLineTotal()
            );
        }
    }

    public record TaxSummaryResponse(
            String taxRateCode,
            BigDecimal taxableAmount,
            BigDecimal vatAmount,
            BigDecimal totalWithVat
    ) {
        public static TaxSummaryResponse from(InvoiceTaxSummary s) {
            return new TaxSummaryResponse(
                    s.getTaxRateCode(),
                    s.getTaxableAmount(),
                    s.getVatAmount(),
                    s.getTotalWithVat()
            );
        }
    }

    public record RevisionResponse(
            UUID id,
            int revisionNo,
            String triggerEvent,
            String snapshotJson,
            String reason,
            UUID createdBy,
            String createdByName,
            Instant createdAt
    ) {
        public static RevisionResponse from(InvoiceRevision r, String createdByName) {
            return new RevisionResponse(
                    r.getId(),
                    r.getRevisionNo(),
                    r.getTriggerEvent(),
                    r.getSnapshotJson(),
                    r.getReason(),
                    r.getCreatedBy(),
                    createdByName,
                    r.getCreatedAt()
            );
        }
    }

    public record InvoiceSummaryResponse(
            UUID id,
            UUID supplierId,
            String supplierName,
            String sellerTaxCode,
            UUID expenseCategoryId,
            String expenseCategoryName,
            InvoiceType invoiceType,
            String invoiceSeries,
            String invoiceNumber,
            LocalDate issueDate,
            LocalDate dueDate,
            String currencyCode,
            BigDecimal subtotal,
            BigDecimal vatAmount,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            BigDecimal remainingAmount,
            ProcessingStatus processingStatus,
            ApprovalStatus approvalStatus,
            PaymentStatus paymentStatus,
            boolean overdue,
            long overdueDays,
            int fileCount,
            Long version,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static InvoiceSummaryResponse from(
                Invoice inv,
                String supplierName,
                String categoryName,
                int fileCount
        ) {
            boolean isOverdue = computeIsOverdue(inv);
            long overdueDays = isOverdue ? ChronoUnit.DAYS.between(inv.getDueDate(), LocalDate.now()) : 0;
            return new InvoiceSummaryResponse(
                    inv.getId(),
                    inv.getSupplierId(),
                    supplierName != null ? supplierName : inv.getSellerNameRaw(),
                    inv.getSellerTaxCode(),
                    inv.getExpenseCategoryId(),
                    categoryName,
                    inv.getInvoiceType(),
                    inv.getInvoiceSeries(),
                    inv.getInvoiceNumber(),
                    inv.getIssueDate(),
                    inv.getDueDate(),
                    inv.getCurrencyCode(),
                    inv.getSubtotal(),
                    inv.getVatAmount(),
                    inv.getTotalAmount(),
                    inv.getPaidAmount(),
                    inv.getRemainingAmount(),
                    inv.getProcessingStatus(),
                    inv.getApprovalStatus(),
                    inv.getPaymentStatus(),
                    isOverdue,
                    overdueDays,
                    fileCount,
                    inv.getVersion(),
                    inv.getCreatedAt(),
                    inv.getUpdatedAt()
            );
        }
    }

    public record InvoiceDetailResponse(
            UUID id,
            UUID supplierId,
            String supplierName,
            UUID expenseCategoryId,
            String expenseCategoryName,
            InvoiceType invoiceType,
            UUID referenceInvoiceId,
            String invoiceSeries,
            String invoiceNumber,
            String taxAuthorityCode,
            String lookupCode,
            LocalDate issueDate,
            LocalDate dueDate,
            String sellerNameRaw,
            String sellerTaxCode,
            String sellerAddressRaw,
            String sellerBankAccountRaw,
            String buyerNameRaw,
            String buyerTaxCode,
            String currencyCode,
            BigDecimal subtotal,
            BigDecimal invoiceDiscountAmount,
            BigDecimal vatAmount,
            BigDecimal otherFeesAmount,
            BigDecimal totalAmount,
            String amountInWords,
            BigDecimal paidAmount,
            BigDecimal remainingAmount,
            ProcessingStatus processingStatus,
            ApprovalStatus approvalStatus,
            PaymentStatus paymentStatus,
            boolean overdue,
            long overdueDays,
            String notes,
            String voidReason,
            UUID createdBy,
            String createdByName,
            Long version,
            List<InvoiceItemResponse> items,
            List<TaxSummaryResponse> taxSummaries,
            List<InvoiceFileResponse> files,
            int revisionCount,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public static boolean computeIsOverdue(Invoice inv) {
        return (inv.getPaymentStatus() == PaymentStatus.UNPAID || inv.getPaymentStatus() == PaymentStatus.PARTIALLY_PAID)
                && inv.getDueDate() != null
                && inv.getDueDate().isBefore(LocalDate.now())
                && inv.getProcessingStatus() != ProcessingStatus.VOIDED
                && inv.getApprovalStatus() != ApprovalStatus.REJECTED;
    }
}
