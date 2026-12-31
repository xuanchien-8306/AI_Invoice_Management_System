package com.aims.modules.ai.dto;

import com.aims.modules.ai.entity.AiExtractionJob;
import com.aims.modules.ai.entity.AiFieldEvaluation;
import com.aims.modules.ai.entity.AiJobStatus;
import com.aims.modules.ai.provider.AiExtractionProvider.ConfidenceEntry;
import com.aims.modules.ai.provider.AiExtractionProvider.ExtractedInvoiceData;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AiExtractionDtos {

    private AiExtractionDtos() {
    }

    public record TriggerExtractionRequest(
            UUID fileId,
            String scenario
    ) {
    }

    public record EvaluateFieldItem(
            @NotBlank(message = "Tên trường không được để trống")
            String fieldName,
            String confirmedValue
    ) {
    }

    public record EvaluateFieldsRequest(
            @NotEmpty(message = "Cần ít nhất 1 trường để đánh giá")
            @Valid
            List<EvaluateFieldItem> fields
    ) {
    }

    public record ApplyExtractionRequest(
            boolean confirmApply,
            UUID supplierId,
            UUID expenseCategoryId,
            String invoiceSeries,
            String invoiceNumber,
            LocalDate issueDate,
            LocalDate dueDate,
            String sellerNameRaw,
            String sellerTaxCode,
            String sellerAddressRaw,
            String sellerBankAccountRaw,
            String buyerNameRaw,
            String buyerTaxCode,
            String amountInWords,
            String notes,
            Long version,
            @Valid
            List<InvoiceItemRequest> items
    ) {
    }

    public record FieldEvaluationResponse(
            UUID id,
            String fieldName,
            String aiValue,
            String confirmedValue,
            boolean exactMatch,
            BigDecimal aiConfidence,
            Instant evaluatedAt
    ) {
        public static FieldEvaluationResponse from(AiFieldEvaluation e) {
            return new FieldEvaluationResponse(
                    e.getId(),
                    e.getFieldName(),
                    e.getAiValue(),
                    e.getConfirmedValue(),
                    e.isExactMatch(),
                    e.getAiConfidence(),
                    e.getEvaluatedAt()
            );
        }
    }

    public record AiJobStatusResponse(
            UUID jobId,
            UUID invoiceId,
            AiJobStatus status,
            int attemptCount,
            int maxAttempts,
            String errorCode,
            String errorMessage,
            Instant startedAt,
            Instant completedAt,
            Instant createdAt
    ) {
        public static AiJobStatusResponse from(AiExtractionJob job) {
            return new AiJobStatusResponse(
                    job.getId(),
                    job.getInvoiceId(),
                    job.getStatus(),
                    job.getAttemptCount(),
                    job.getMaxAttempts(),
                    job.getErrorCode(),
                    job.getErrorMessage(),
                    job.getStartedAt(),
                    job.getCompletedAt(),
                    job.getCreatedAt()
            );
        }
    }

    public record AiExtractionResponse(
            UUID invoiceId,
            UUID jobId,
            UUID resultId,
            AiJobStatus jobStatus,
            int attemptNo,
            String provider,
            String modelName,
            String promptVersion,
            boolean simulated,
            BigDecimal avgConfidence,
            Integer processingMs,
            List<String> imageQualityWarnings,
            ExtractedInvoiceData extractedData,
            Map<String, ConfidenceEntry> confidenceMap,
            List<FieldEvaluationResponse> evaluations,
            String legalNotice,
            String errorCode,
            String errorMessage,
            Instant startedAt,
            Instant completedAt,
            Instant createdAt
    ) {
    }
}
