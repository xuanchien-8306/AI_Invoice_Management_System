package com.aims.modules.ai.provider;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Adapter Pattern interface for invoice AI extraction providers.
 * Allows seamless swapping between MOCK_AI, PaddleOCR (local CPU), Gemini, or OpenAI
 * without modifying core invoice or reconciliation business logic.
 */
public interface AiExtractionProvider {

    String getProviderCode();

    String getModelName();

    String getPromptVersion();

    boolean isSimulated();

    AiProviderOutput extract(AiProviderRequest request);

    record AiProviderRequest(
            UUID invoiceId,
            List<FileDescriptor> files,
            String scenarioHint,
            String companyLegalName,
            String companyTaxCode
    ) {
    }

    record FileDescriptor(
            UUID fileId,
            String originalFilename,
            String mimeType,
            int pageCount,
            String sha256Hash
    ) {
    }

    record ConfidenceEntry(
            BigDecimal score,
            Integer page
    ) {
    }

    record ExtractedItemData(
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
    }

    record ExtractedInvoiceData(
            String invoiceSeries,
            String invoiceNumber,
            String issueDate,
            String dueDate,
            String sellerName,
            String sellerTaxCode,
            String sellerAddress,
            String sellerBankAccount,
            String buyerName,
            String buyerTaxCode,
            String currencyCode,
            BigDecimal subtotal,
            BigDecimal vatAmount,
            BigDecimal totalAmount,
            String amountInWords,
            List<ExtractedItemData> items
    ) {
    }

    record AiProviderOutput(
            String provider,
            String modelName,
            String promptVersion,
            boolean simulated,
            String scenarioApplied,
            Map<String, Object> rawPayload,
            ExtractedInvoiceData normalizedData,
            Map<String, ConfidenceEntry> confidenceMap,
            BigDecimal avgConfidence,
            List<String> imageQualityWarnings,
            int pageCount,
            int inputTokens,
            int outputTokens,
            BigDecimal estimatedCostUsd,
            int processingMs,
            String legalNotice
    ) {
    }
}
