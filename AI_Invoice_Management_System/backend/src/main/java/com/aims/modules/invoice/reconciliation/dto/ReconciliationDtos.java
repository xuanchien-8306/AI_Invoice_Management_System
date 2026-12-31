package com.aims.modules.invoice.reconciliation.dto;

import com.aims.modules.invoice.reconciliation.entity.AlertSeverity;
import com.aims.modules.invoice.reconciliation.entity.AlertStatus;
import com.aims.modules.invoice.reconciliation.entity.BlockingPolicy;
import com.aims.modules.invoice.reconciliation.entity.ReconciliationLayer;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ReconciliationDtos {

    private ReconciliationDtos() {
    }

    public record HandleAlertRequest(
            @NotBlank(message = "Hành động xử lý không được để trống (ACKNOWLEDGE hoặc OVERRIDE)")
            String action,
            String reason
    ) {
    }

    public record AlertSummaryCounts(
            int criticalCount,
            int warningCount,
            int infoCount,
            int openHardBlockCount,
            int openSoftOverrideCount
    ) {
    }

    public record ReconciliationAlertResponse(
            UUID alertId,
            UUID invoiceId,
            String invoiceSeries,
            String invoiceNumber,
            String sellerName,
            LocalDate issueDate,
            BigDecimal totalAmount,
            int runNo,
            String ruleCode,
            ReconciliationLayer layer,
            AlertSeverity severity,
            BlockingPolicy blockingPolicy,
            String fieldName,
            AlertStatus status,
            String message,
            Map<String, Object> details,
            String overrideReason,
            UUID handledBy,
            String handledByName,
            Instant handledAt,
            Instant createdAt
    ) {
    }

    public record InvoiceReconciliationResponse(
            UUID invoiceId,
            int runNo,
            boolean canSubmitForApproval,
            String legalLayerNotice,
            AlertSummaryCounts summary,
            List<ReconciliationAlertResponse> alerts
    ) {
    }
}
