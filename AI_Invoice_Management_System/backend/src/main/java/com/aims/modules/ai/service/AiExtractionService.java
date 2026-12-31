package com.aims.modules.ai.service;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.SystemConfigurationRepository;
import com.aims.modules.ai.dto.AiExtractionDtos.AiExtractionResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.AiJobStatusResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.ApplyExtractionRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.EvaluateFieldItem;
import com.aims.modules.ai.dto.AiExtractionDtos.EvaluateFieldsRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.FieldEvaluationResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.TriggerExtractionRequest;
import com.aims.modules.ai.entity.AiExtractionJob;
import com.aims.modules.ai.entity.AiExtractionResult;
import com.aims.modules.ai.entity.AiFieldEvaluation;
import com.aims.modules.ai.entity.AiJobStatus;
import com.aims.modules.ai.entity.AiUsageLog;
import com.aims.modules.ai.provider.AiExtractionProvider;
import com.aims.modules.ai.provider.AiExtractionProvider.AiProviderOutput;
import com.aims.modules.ai.provider.AiExtractionProvider.AiProviderRequest;
import com.aims.modules.ai.provider.AiExtractionProvider.ConfidenceEntry;
import com.aims.modules.ai.provider.AiExtractionProvider.ExtractedInvoiceData;
import com.aims.modules.ai.provider.AiExtractionProvider.FileDescriptor;
import com.aims.modules.ai.provider.AiProviderException;
import com.aims.modules.ai.provider.MockAiExtractionProvider;
import com.aims.modules.ai.repository.AiExtractionJobRepository;
import com.aims.modules.ai.repository.AiExtractionResultRepository;
import com.aims.modules.ai.repository.AiFieldEvaluationRepository;
import com.aims.modules.ai.repository.AiUsageLogRepository;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.file.entity.InvoiceFile;
import com.aims.modules.file.repository.InvoiceFileRepository;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.event.InvoiceDataChangedEvent;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.invoice.service.InvoiceService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class AiExtractionService {

    private static final String DEFAULT_LEGAL_NOTICE =
            "Dữ liệu do AI trích xuất chỉ mang tính hỗ trợ đối chiếu. Kế toán chịu trách nhiệm kiểm tra và xác nhận.";

    private final AiExtractionProvider extractionProvider;
    private final AiExtractionJobRepository jobRepository;
    private final AiExtractionResultRepository resultRepository;
    private final AiFieldEvaluationRepository evaluationRepository;
    private final AiUsageLogRepository usageLogRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceFileRepository fileRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final SystemConfigurationRepository configRepository;
    private final InvoiceService invoiceService;
    private final AuditService auditService;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;

    public AiExtractionService(
            AiExtractionProvider extractionProvider,
            AiExtractionJobRepository jobRepository,
            AiExtractionResultRepository resultRepository,
            AiFieldEvaluationRepository evaluationRepository,
            AiUsageLogRepository usageLogRepository,
            InvoiceRepository invoiceRepository,
            InvoiceFileRepository fileRepository,
            CompanyProfileRepository companyProfileRepository,
            SystemConfigurationRepository configRepository,
            InvoiceService invoiceService,
            AuditService auditService,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper
    ) {
        this.extractionProvider = extractionProvider;
        this.jobRepository = jobRepository;
        this.resultRepository = resultRepository;
        this.evaluationRepository = evaluationRepository;
        this.usageLogRepository = usageLogRepository;
        this.invoiceRepository = invoiceRepository;
        this.fileRepository = fileRepository;
        this.companyProfileRepository = companyProfileRepository;
        this.configRepository = configRepository;
        this.invoiceService = invoiceService;
        this.auditService = auditService;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AiExtractionResponse triggerExtraction(
            UUID invoiceId,
            TriggerExtractionRequest req,
            UUID actorId,
            String actorRole
    ) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        ensureExtractable(invoice);

        if (jobRepository.existsByInvoiceIdAndStatusIn(invoiceId, List.of(AiJobStatus.QUEUED, AiJobStatus.RUNNING))) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "AI_JOB_ALREADY_RUNNING",
                    "Hóa đơn đang có tiến trình AI trích xuất đang chạy"
            );
        }

        enforceMonthlyCallQuota();

        List<InvoiceFile> allFiles = fileRepository.findByInvoiceIdOrderByPageOrderAscCreatedAtAsc(invoiceId);
        if (allFiles.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVOICE_FILE_REQUIRED",
                    "Hóa đơn chưa có tệp chứng từ nào để AI trích xuất"
            );
        }

        List<InvoiceFile> targetFiles = allFiles;
        if (req != null && req.fileId() != null) {
            InvoiceFile specific = fileRepository.findById(req.fileId())
                    .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "FILE_NOT_FOUND", "Không tìm thấy tệp chứng từ"));
            if (!specific.getInvoiceId().equals(invoiceId)) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "FILE_NOT_BELONG_TO_INVOICE",
                        "Tệp chứng từ không thuộc hóa đơn này"
                );
            }
            targetFiles = List.of(specific);
        }

        int attemptNo = resultRepository.countByInvoiceId(invoiceId) + 1;
        Instant startedAt = Instant.now();

        AiExtractionJob job = new AiExtractionJob();
        job.setInvoiceId(invoiceId);
        job.setStatus(AiJobStatus.RUNNING);
        job.setAttemptCount(attemptNo);
        job.setLockedBy("local-sync-worker");
        job.setLockedUntil(startedAt.plusSeconds(120));
        job.setStartedAt(startedAt);
        job = jobRepository.saveAndFlush(job);

        invoice.setProcessingStatus(ProcessingStatus.AI_PROCESSING);
        invoiceRepository.saveAndFlush(invoice);

        CompanyProfile company = companyProfileRepository.findById((short) 1).orElse(null);
        List<FileDescriptor> descriptors = targetFiles.stream()
                .map(f -> new FileDescriptor(
                        f.getId(),
                        f.getOriginalFilename(),
                        f.getMimeType(),
                        f.getPageCount(),
                        f.getSha256Hash()
                ))
                .toList();

        AiProviderRequest providerRequest = new AiProviderRequest(
                invoiceId,
                descriptors,
                req != null ? req.scenario() : null,
                company != null ? company.getLegalName() : null,
                company != null ? company.getTaxCode() : null
        );

        try {
            AiProviderOutput output = extractionProvider.extract(providerRequest);

            AiExtractionResult result = new AiExtractionResult();
            result.setInvoiceId(invoiceId);
            result.setJobId(job.getId());
            result.setAttemptNo(attemptNo);
            result.setProvider(output.provider());
            result.setModelName(output.modelName());
            result.setPromptVersion(output.promptVersion());
            result.setRawJson(toJson(output.rawPayload()));
            result.setNormalizedJson(toJson(output.normalizedData()));
            result.setConfidenceMap(toJson(output.confidenceMap()));
            result.setAvgConfidence(output.avgConfidence());
            result.setImageQualityWarnings(toJson(output.imageQualityWarnings()));
            result.setProcessingMs(output.processingMs());
            result = resultRepository.saveAndFlush(result);

            job.setStatus(AiJobStatus.SUCCEEDED);
            job.setCompletedAt(Instant.now());
            job.setLockedBy(null);
            job.setLockedUntil(null);
            jobRepository.saveAndFlush(job);

            // AI NEVER overwrites invoice financial fields automatically or auto-approves.
            // It only moves processingStatus to NEEDS_REVIEW so accountant can inspect & confirm.
            invoice.setProcessingStatus(ProcessingStatus.NEEDS_REVIEW);
            invoiceRepository.saveAndFlush(invoice);

            saveUsageLog(job.getId(), invoiceId, output.provider(), output.modelName(),
                    output.pageCount(), output.inputTokens(), output.outputTokens(),
                    output.estimatedCostUsd(), output.processingMs(), 200, true);

            auditService.record(
                    "AI_EXTRACTION",
                    invoiceId.toString(),
                    "AI_EXTRACT_SUCCEEDED",
                    false,
                    actorId,
                    actorRole,
                    null,
                    Map.of(
                            "jobId", job.getId(),
                            "resultId", result.getId(),
                            "attemptNo", attemptNo,
                            "provider", output.provider(),
                            "simulated", output.simulated(),
                            "avgConfidence", output.avgConfidence()
                    ),
                    null
            );

            return toExtractionResponse(job, result, List.of());
        } catch (AiProviderException ex) {
            job.setStatus(AiJobStatus.FAILED);
            job.setErrorCode(ex.getErrorCode());
            job.setErrorMessage(ex.getMessage());
            job.setCompletedAt(Instant.now());
            job.setLockedBy(null);
            job.setLockedUntil(null);
            jobRepository.saveAndFlush(job);

            // Preserve all existing invoice fields; only update processingStatus = AI_FAILED
            invoice.setProcessingStatus(ProcessingStatus.AI_FAILED);
            invoiceRepository.saveAndFlush(invoice);

            int totalPages = targetFiles.stream().mapToInt(f -> Math.max(1, f.getPageCount())).sum();
            saveUsageLog(job.getId(), invoiceId, extractionProvider.getProviderCode(),
                    extractionProvider.getModelName(), totalPages, 0, 0, BigDecimal.ZERO,
                    (int) Math.max(1, Instant.now().toEpochMilli() - startedAt.toEpochMilli()),
                    ex.getHttpStatus(), false);

            auditService.record(
                    "AI_EXTRACTION",
                    invoiceId.toString(),
                    "AI_EXTRACT_FAILED",
                    false,
                    actorId,
                    actorRole,
                    null,
                    Map.of("jobId", job.getId(), "errorCode", ex.getErrorCode()),
                    ex.getMessage()
            );

            return toFailedResponse(job);
        }
    }

    @Transactional(readOnly = true)
    public AiExtractionResponse getLatestExtraction(UUID invoiceId) {
        findInvoiceOrThrow(invoiceId);
        AiExtractionJob latestJob = jobRepository.findFirstByInvoiceIdOrderByCreatedAtDesc(invoiceId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "AI_EXTRACTION_NOT_FOUND",
                        "Hóa đơn chưa có lượt trích xuất AI nào"
                ));

        return resultRepository.findByJobId(latestJob.getId())
                .map(res -> {
                    List<FieldEvaluationResponse> evals = evaluationRepository
                            .findByExtractionResultIdOrderByEvaluatedAtDesc(res.getId()).stream()
                            .map(FieldEvaluationResponse::from)
                            .toList();
                    return toExtractionResponse(latestJob, res, evals);
                })
                .orElseGet(() -> toFailedResponse(latestJob));
    }

    @Transactional(readOnly = true)
    public AiJobStatusResponse getJobStatus(UUID jobId) {
        AiExtractionJob job = jobRepository.findById(jobId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "AI_JOB_NOT_FOUND", "Không tìm thấy tiến trình AI"));
        return AiJobStatusResponse.from(job);
    }

    @Transactional(readOnly = true)
    public List<AiExtractionResponse> getExtractionHistory(UUID invoiceId) {
        findInvoiceOrThrow(invoiceId);
        List<AiExtractionJob> jobs = jobRepository.findByInvoiceIdOrderByCreatedAtDesc(invoiceId);
        List<AiExtractionResponse> history = new ArrayList<>();
        for (AiExtractionJob job : jobs) {
            AiExtractionResult res = resultRepository.findByJobId(job.getId()).orElse(null);
            if (res != null) {
                List<FieldEvaluationResponse> evals = evaluationRepository
                        .findByExtractionResultIdOrderByEvaluatedAtDesc(res.getId()).stream()
                        .map(FieldEvaluationResponse::from)
                        .toList();
                history.add(toExtractionResponse(job, res, evals));
            } else {
                history.add(toFailedResponse(job));
            }
        }
        return history;
    }

    @Transactional
    public List<FieldEvaluationResponse> evaluateFields(
            UUID invoiceId,
            EvaluateFieldsRequest req,
            UUID actorId,
            String actorRole
    ) {
        findInvoiceOrThrow(invoiceId);
        AiExtractionResult latestResult = resultRepository.findFirstByInvoiceIdOrderByAttemptNoDesc(invoiceId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "AI_RESULT_NOT_FOUND",
                        "Chưa có kết quả trích xuất AI để đánh giá trường dữ liệu"
                ));

        ExtractedInvoiceData extracted = parseNormalized(latestResult.getNormalizedJson());
        Map<String, ConfidenceEntry> confidenceMap = parseConfidenceMap(latestResult.getConfidenceMap());

        List<FieldEvaluationResponse> saved = new ArrayList<>();
        for (EvaluateFieldItem item : req.fields()) {
            String aiVal = extractFieldValue(extracted, item.fieldName());
            String confirmedVal = item.confirmedValue() != null ? item.confirmedValue().trim() : null;
            boolean exactMatch = normalizeCompare(aiVal).equals(normalizeCompare(confirmedVal));
            BigDecimal conf = confidenceMap.containsKey(item.fieldName())
                    ? confidenceMap.get(item.fieldName()).score()
                    : null;

            AiFieldEvaluation eval = new AiFieldEvaluation();
            eval.setInvoiceId(invoiceId);
            eval.setExtractionResultId(latestResult.getId());
            eval.setFieldName(item.fieldName());
            eval.setAiValue(aiVal);
            eval.setConfirmedValue(confirmedVal);
            eval.setExactMatch(exactMatch);
            eval.setAiConfidence(conf);
            saved.add(FieldEvaluationResponse.from(evaluationRepository.save(eval)));
        }

        auditService.record(
                "AI_EXTRACTION",
                invoiceId.toString(),
                "EVALUATE_AI_FIELDS",
                false,
                actorId,
                actorRole,
                null,
                Map.of("resultId", latestResult.getId(), "evaluatedCount", saved.size()),
                null
        );
        return saved;
    }

    @Transactional
    public InvoiceDetailResponse applyExtractionToInvoice(
            UUID invoiceId,
            ApplyExtractionRequest req,
            UUID actorId,
            String actorRole
    ) {
        if (!req.confirmApply()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "CONFIRMATION_REQUIRED",
                    "Vui lòng xác nhận (confirmApply = true) trước khi áp dụng dữ liệu AI vào hóa đơn"
            );
        }

        Invoice invoice = findInvoiceOrThrow(invoiceId);
        AiExtractionResult latestResult = resultRepository.findFirstByInvoiceIdOrderByAttemptNoDesc(invoiceId)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "AI_RESULT_NOT_FOUND",
                        "Hóa đơn chưa có kết quả trích xuất AI để áp dụng"
                ));

        SaveInvoiceRequest saveReq = new SaveInvoiceRequest(
                req.supplierId(),
                req.expenseCategoryId(),
                invoice.getInvoiceType(),
                invoice.getReferenceInvoiceId(),
                req.invoiceSeries(),
                req.invoiceNumber(),
                invoice.getTaxAuthorityCode(),
                invoice.getLookupCode(),
                req.issueDate(),
                req.dueDate(),
                req.sellerNameRaw(),
                req.sellerTaxCode(),
                req.sellerAddressRaw(),
                req.sellerBankAccountRaw(),
                req.buyerNameRaw(),
                req.buyerTaxCode(),
                invoice.getInvoiceDiscountAmount(),
                invoice.getOtherFeesAmount(),
                req.amountInWords(),
                req.notes(),
                req.version(),
                req.items()
        );

        InvoiceDetailResponse updated = invoiceService.updateInvoice(invoiceId, saveReq, actorId, actorRole);

        // Record extraction source & field-level accuracy evaluations against AI result
        Invoice refreshed = findInvoiceOrThrow(invoiceId);
        refreshed.setExtractionSource("MOCK_AI".equals(latestResult.getProvider()) ? "MOCK_AI_CONFIRMED" : "AI_CONFIRMED");
        invoiceRepository.saveAndFlush(refreshed);

        recordFieldEvaluationsFromApply(invoiceId, latestResult, updated);

        auditService.record(
                "AI_EXTRACTION",
                invoiceId.toString(),
                "APPLY_AI_EXTRACTION",
                true,
                actorId,
                actorRole,
                null,
                Map.of("resultId", latestResult.getId(), "provider", latestResult.getProvider()),
                "Kế toán xác nhận áp dụng dữ liệu AI vào hóa đơn nháp"
        );

        eventPublisher.publishEvent(new InvoiceDataChangedEvent(invoiceId, actorId, actorRole));
        return updated;
    }

    private void recordFieldEvaluationsFromApply(UUID invoiceId, AiExtractionResult result, InvoiceDetailResponse applied) {
        ExtractedInvoiceData extracted = parseNormalized(result.getNormalizedJson());
        Map<String, ConfidenceEntry> confidenceMap = parseConfidenceMap(result.getConfidenceMap());

        Map<String, String> confirmedMap = new LinkedHashMap<>();
        confirmedMap.put("invoiceSeries", applied.invoiceSeries());
        confirmedMap.put("invoiceNumber", applied.invoiceNumber());
        confirmedMap.put("issueDate", applied.issueDate() != null ? applied.issueDate().toString() : null);
        confirmedMap.put("dueDate", applied.dueDate() != null ? applied.dueDate().toString() : null);
        confirmedMap.put("sellerName", applied.sellerNameRaw());
        confirmedMap.put("sellerTaxCode", applied.sellerTaxCode());
        confirmedMap.put("sellerAddress", applied.sellerAddressRaw());
        confirmedMap.put("sellerBankAccount", applied.sellerBankAccountRaw());
        confirmedMap.put("buyerTaxCode", applied.buyerTaxCode());
        confirmedMap.put("totalAmount", applied.totalAmount() != null ? applied.totalAmount().stripTrailingZeros().toPlainString() : null);

        for (Map.Entry<String, String> entry : confirmedMap.entrySet()) {
            String field = entry.getKey();
            String aiVal = extractFieldValue(extracted, field);
            String confirmedVal = entry.getValue();
            AiFieldEvaluation eval = new AiFieldEvaluation();
            eval.setInvoiceId(invoiceId);
            eval.setExtractionResultId(result.getId());
            eval.setFieldName(field);
            eval.setAiValue(aiVal);
            eval.setConfirmedValue(confirmedVal);
            eval.setExactMatch(normalizeCompare(aiVal).equals(normalizeCompare(confirmedVal)));
            eval.setAiConfidence(confidenceMap.containsKey(field) ? confidenceMap.get(field).score() : null);
            evaluationRepository.save(eval);
        }
    }

    private void ensureExtractable(Invoice invoice) {
        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_VOIDED", "Không thể trích xuất AI cho hóa đơn đã hủy");
        }
        if (invoice.getProcessingStatus() == ProcessingStatus.VERIFIED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_ALREADY_VERIFIED", "Hóa đơn đã được xác nhận (VERIFIED), không thể chạy lại AI");
        }
        if (invoice.getApprovalStatus() == ApprovalStatus.PENDING_APPROVAL || invoice.getApprovalStatus() == ApprovalStatus.APPROVED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_LOCKED", "Hóa đơn đang chờ duyệt hoặc đã phê duyệt, không thể chạy lại AI");
        }
    }

    private void enforceMonthlyCallQuota() {
        int limit = configRepository.findById("monthly_ai_call_limit")
                .map(SystemConfiguration::getConfigValue)
                .map(v -> {
                    try {
                        return Integer.parseInt(v.trim());
                    } catch (NumberFormatException ex) {
                        return 1000;
                    }
                })
                .orElse(1000);

        Instant monthStart = LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        long used = usageLogRepository.countByCreatedAtGreaterThanEqual(monthStart);
        if (used >= limit) {
            throw new BusinessException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "AI_MONTHLY_QUOTA_EXCEEDED",
                    "Đã đạt giới hạn lượt trích xuất AI hàng tháng (" + limit + " lượt)"
            );
        }
    }

    private void saveUsageLog(
            UUID jobId,
            UUID invoiceId,
            String provider,
            String modelName,
            int pageCount,
            int inputTokens,
            int outputTokens,
            BigDecimal estimatedCostUsd,
            int latencyMs,
            int httpStatus,
            boolean success
    ) {
        AiUsageLog log = new AiUsageLog();
        log.setJobId(jobId);
        log.setInvoiceId(invoiceId);
        log.setProvider(provider);
        log.setModelName(modelName);
        log.setPageCount(pageCount);
        log.setInputTokens(inputTokens);
        log.setOutputTokens(outputTokens);
        log.setEstimatedCostUsd(estimatedCostUsd != null ? estimatedCostUsd : BigDecimal.ZERO);
        log.setLatencyMs(latencyMs);
        log.setHttpStatus(httpStatus);
        log.setSuccess(success);
        usageLogRepository.save(log);
    }

    private AiExtractionResponse toExtractionResponse(
            AiExtractionJob job,
            AiExtractionResult result,
            List<FieldEvaluationResponse> evals
    ) {
        boolean simulated = MockAiExtractionProvider.PROVIDER_CODE.equals(result.getProvider());
        return new AiExtractionResponse(
                job.getInvoiceId(),
                job.getId(),
                result.getId(),
                job.getStatus(),
                result.getAttemptNo(),
                result.getProvider(),
                result.getModelName(),
                result.getPromptVersion(),
                simulated,
                result.getAvgConfidence(),
                result.getProcessingMs(),
                parseWarnings(result.getImageQualityWarnings()),
                parseNormalized(result.getNormalizedJson()),
                parseConfidenceMap(result.getConfidenceMap()),
                evals,
                simulated ? MockAiExtractionProvider.SIMULATED_LEGAL_NOTICE : DEFAULT_LEGAL_NOTICE,
                job.getErrorCode(),
                job.getErrorMessage(),
                job.getStartedAt(),
                job.getCompletedAt(),
                result.getCreatedAt()
        );
    }

    private AiExtractionResponse toFailedResponse(AiExtractionJob job) {
        return new AiExtractionResponse(
                job.getInvoiceId(),
                job.getId(),
                null,
                job.getStatus(),
                job.getAttemptCount(),
                extractionProvider.getProviderCode(),
                extractionProvider.getModelName(),
                extractionProvider.getPromptVersion(),
                extractionProvider.isSimulated(),
                null,
                null,
                List.of(),
                null,
                Map.of(),
                List.of(),
                extractionProvider.isSimulated() ? MockAiExtractionProvider.SIMULATED_LEGAL_NOTICE : DEFAULT_LEGAL_NOTICE,
                job.getErrorCode(),
                job.getErrorMessage(),
                job.getStartedAt(),
                job.getCompletedAt(),
                job.getCreatedAt()
        );
    }

    private ExtractedInvoiceData parseNormalized(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, ExtractedInvoiceData.class);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }

    private Map<String, ConfidenceEntry> parseConfidenceMap(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return Map.of();
        }
    }

    private List<String> parseWarnings(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return List.of();
        }
    }

    private String extractFieldValue(ExtractedInvoiceData data, String fieldName) {
        if (data == null || fieldName == null) return null;
        return switch (fieldName) {
            case "invoiceSeries" -> data.invoiceSeries();
            case "invoiceNumber" -> data.invoiceNumber();
            case "issueDate" -> data.issueDate();
            case "dueDate" -> data.dueDate();
            case "sellerName" -> data.sellerName();
            case "sellerTaxCode" -> data.sellerTaxCode();
            case "sellerAddress" -> data.sellerAddress();
            case "sellerBankAccount" -> data.sellerBankAccount();
            case "buyerName" -> data.buyerName();
            case "buyerTaxCode" -> data.buyerTaxCode();
            case "subtotal" -> data.subtotal() != null ? data.subtotal().stripTrailingZeros().toPlainString() : null;
            case "vatAmount" -> data.vatAmount() != null ? data.vatAmount().stripTrailingZeros().toPlainString() : null;
            case "totalAmount" -> data.totalAmount() != null ? data.totalAmount().stripTrailingZeros().toPlainString() : null;
            default -> null;
        };
    }

    private String normalizeCompare(String val) {
        return Objects.toString(val, "").trim();
    }

    private Invoice findInvoiceOrThrow(UUID id) {
        return invoiceRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Không tìm thấy hóa đơn"));
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException ex) {
            return "{}";
        }
    }
}
