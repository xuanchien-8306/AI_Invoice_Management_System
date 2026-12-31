package com.aims.modules.report.dto;

import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.supplier.entity.SupplierStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class ReportDtos {

    private ReportDtos() {
    }

    public record MonthlySeriesPoint(
            String month,
            long invoiceCount,
            BigDecimal totalAmount,
            BigDecimal paidAmount
    ) {
    }

    public record StatusCountPoint(
            String status,
            long count,
            BigDecimal amount
    ) {
    }

    public record TopSupplierPoint(
            UUID supplierId,
            String supplierName,
            long invoiceCount,
            BigDecimal totalAmount,
            BigDecimal remainingAmount
    ) {
    }

    public record SystemMetrics(
            long totalUsers,
            long activeUsers,
            long totalSuppliers,
            long aiCallsThisMonth,
            long aiFailedCallsThisMonth
    ) {
    }

    public record DashboardSummaryResponse(
            String roleScope,
            LocalDate fromDate,
            LocalDate toDate,
            long totalInvoices,
            BigDecimal totalInvoiceAmount,
            long needsReviewCount,
            long pendingApprovalCount,
            long approvedCount,
            BigDecimal totalPaidAmount,
            BigDecimal totalUnpaidAmount,
            long overdueCount,
            BigDecimal overdueAmount,
            long openAlertsCount,
            long criticalAlertsCount,
            SystemMetrics systemMetrics,
            List<MonthlySeriesPoint> monthlySeries,
            List<StatusCountPoint> processingBreakdown,
            List<StatusCountPoint> paymentBreakdown,
            List<TopSupplierPoint> topSuppliers
    ) {
    }

    // ==================== 1. AP AGING ====================

    public record ApAgingBucketSummary(
            BigDecimal notDueAmount,
            long notDueCount,
            BigDecimal overdue1To15Amount,
            long overdue1To15Count,
            BigDecimal overdue16To30Amount,
            long overdue16To30Count,
            BigDecimal overdueOver30Amount,
            long overdueOver30Count,
            BigDecimal noDueDateAmount,
            long noDueDateCount,
            BigDecimal totalRemainingAmount
    ) {
    }

    public record ApAgingItem(
            UUID invoiceId,
            String invoiceSeries,
            String invoiceNumber,
            UUID supplierId,
            String supplierName,
            LocalDate issueDate,
            LocalDate dueDate,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            BigDecimal remainingAmount,
            long overdueDays,
            String agingBucket,
            PaymentStatus paymentStatus
    ) {
    }

    public record ApAgingReportResponse(
            LocalDate asOfDate,
            ApAgingBucketSummary summary,
            List<ApAgingItem> items
    ) {
    }

    // ==================== 2. EXPENSE REPORT ====================

    public record ExpenseCategorySummary(
            UUID categoryId,
            String categoryName,
            long invoiceCount,
            BigDecimal subtotal,
            BigDecimal vatAmount,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            BigDecimal remainingAmount
    ) {
    }

    public record ExpenseReportItem(
            UUID invoiceId,
            String invoiceSeries,
            String invoiceNumber,
            LocalDate issueDate,
            String supplierName,
            String categoryName,
            ApprovalStatus approvalStatus,
            PaymentStatus paymentStatus,
            BigDecimal subtotal,
            BigDecimal vatAmount,
            BigDecimal totalAmount,
            BigDecimal paidAmount,
            BigDecimal remainingAmount
    ) {
    }

    public record ExpenseReportResponse(
            LocalDate fromDate,
            LocalDate toDate,
            BigDecimal totalSubtotal,
            BigDecimal totalVat,
            BigDecimal totalAmount,
            BigDecimal totalPaid,
            BigDecimal totalRemaining,
            List<ExpenseCategorySummary> byCategory,
            List<ExpenseReportItem> items
    ) {
    }

    // ==================== 3. INPUT VAT REPORT ====================

    public record VatRateSummary(
            String taxRateCode,
            String taxRateLabel,
            long lineGroupCount,
            BigDecimal taxableAmount,
            BigDecimal vatAmount,
            BigDecimal totalWithVat
    ) {
    }

    public record InputVatReportItem(
            UUID invoiceId,
            String invoiceSeries,
            String invoiceNumber,
            LocalDate issueDate,
            String sellerName,
            String sellerTaxCode,
            String taxRateCode,
            String taxRateLabel,
            BigDecimal taxableAmount,
            BigDecimal vatAmount,
            BigDecimal totalWithVat
    ) {
    }

    public record InputVatReportResponse(
            LocalDate fromDate,
            LocalDate toDate,
            BigDecimal totalTaxableAmount,
            BigDecimal totalVatAmount,
            BigDecimal totalWithVat,
            List<VatRateSummary> byTaxRate,
            List<InputVatReportItem> items
    ) {
    }

    // ==================== 4. SUPPLIER SUMMARY ====================

    public record SupplierSummaryItem(
            UUID supplierId,
            String supplierName,
            String taxCode,
            SupplierStatus status,
            long invoiceCount,
            BigDecimal totalInvoiced,
            BigDecimal totalPaid,
            BigDecimal totalRemaining,
            long overdueCount
    ) {
    }

    public record SupplierSummaryReportResponse(
            LocalDate fromDate,
            LocalDate toDate,
            long totalSuppliers,
            long totalInvoices,
            BigDecimal totalInvoiced,
            BigDecimal totalPaid,
            BigDecimal totalRemaining,
            List<SupplierSummaryItem> items
    ) {
    }
}
