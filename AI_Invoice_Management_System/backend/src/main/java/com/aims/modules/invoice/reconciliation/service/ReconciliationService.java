package com.aims.modules.invoice.reconciliation.service;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.SystemConfigurationRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.ai.entity.AiExtractionResult;
import com.aims.modules.ai.provider.AiExtractionProvider.ConfidenceEntry;
import com.aims.modules.ai.provider.AiExtractionProvider.ExtractedInvoiceData;
import com.aims.modules.ai.repository.AiExtractionResultRepository;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.file.entity.InvoiceFile;
import com.aims.modules.file.repository.InvoiceFileRepository;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.InvoiceItem;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.event.InvoiceDataChangedEvent;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.AlertSummaryCounts;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.HandleAlertRequest;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.InvoiceReconciliationResponse;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.ReconciliationAlertResponse;
import com.aims.modules.invoice.reconciliation.entity.AlertSeverity;
import com.aims.modules.invoice.reconciliation.entity.AlertStatus;
import com.aims.modules.invoice.reconciliation.entity.BlockingPolicy;
import com.aims.modules.invoice.reconciliation.entity.ReconciliationAlert;
import com.aims.modules.invoice.reconciliation.entity.ReconciliationLayer;
import com.aims.modules.invoice.reconciliation.repository.ReconciliationAlertRepository;
import com.aims.modules.invoice.repository.InvoiceItemRepository;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.criteria.Predicate;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 3-Layer Reconciliation Engine per SRS Section 4.5:
 * - Layer 1 (RULE_L1): Deterministic rules (duplicates, buyer/seller tax codes, dates, math/VAT rounding).
 * - Layer 2 (CROSS_AI_L2): Master data cross-check, supplier bank verification, soft duplicates, amount anomaly, AI confidence.
 * - Layer 3 (Human Only): Legal verification notice — AI/system never concludes legal validity.
 */
@Service
public class ReconciliationService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final BigDecimal CRITICAL_CONFIDENCE_THRESHOLD = new BigDecimal("0.850");
    private static final BigDecimal ANOMALY_MULTIPLIER = new BigDecimal("2.5");
    private static final Pattern VN_TAX_CODE_PATTERN = Pattern.compile("^\\d{10}(-\\d{3})?$");
    private static final Set<String> CRITICAL_AI_FIELDS = Set.of(
            "invoiceSeries", "invoiceNumber", "issueDate", "sellerTaxCode", "buyerTaxCode", "totalAmount"
    );
    public static final String LAYER_3_LEGAL_NOTICE =
            "Lớp 3 (Xác minh pháp lý): Tính hợp pháp hóa đơn trên Cổng Tổng cục Thuế, chữ ký số người bán và tính hợp lý chi phí "
                    + "thuộc trách nhiệm kiểm tra của Kế toán & Quản lý. Hệ thống không tự kết luận tính hợp pháp hay gian lận.";

    private final ReconciliationAlertRepository alertRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository itemRepository;
    private final InvoiceFileRepository fileRepository;
    private final SupplierRepository supplierRepository;
    private final SupplierBankAccountRepository bankAccountRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final SystemConfigurationRepository configRepository;
    private final TaxRateRepository taxRateRepository;
    private final AiExtractionResultRepository aiResultRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public ReconciliationService(
            ReconciliationAlertRepository alertRepository,
            InvoiceRepository invoiceRepository,
            InvoiceItemRepository itemRepository,
            InvoiceFileRepository fileRepository,
            SupplierRepository supplierRepository,
            SupplierBankAccountRepository bankAccountRepository,
            CompanyProfileRepository companyProfileRepository,
            SystemConfigurationRepository configRepository,
            TaxRateRepository taxRateRepository,
            AiExtractionResultRepository aiResultRepository,
            UserRepository userRepository,
            AuditService auditService,
            ObjectMapper objectMapper
    ) {
        this.alertRepository = alertRepository;
        this.invoiceRepository = invoiceRepository;
        this.itemRepository = itemRepository;
        this.fileRepository = fileRepository;
        this.supplierRepository = supplierRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.companyProfileRepository = companyProfileRepository;
        this.configRepository = configRepository;
        this.taxRateRepository = taxRateRepository;
        this.aiResultRepository = aiResultRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @EventListener
    public void onInvoiceDataChanged(InvoiceDataChangedEvent event) {
        runReconciliation(event.invoiceId(), event.actorId(), event.actorRole());
    }

    @Transactional
    public InvoiceReconciliationResponse runReconciliation(UUID invoiceId, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        CompanyProfile company = companyProfileRepository.findById((short) 1).orElse(null);
        BigDecimal roundingTolerance = resolveRoundingTolerance();

        List<InvoiceItem> items = itemRepository.findByInvoiceIdOrderByLineNoAsc(invoiceId);
        List<InvoiceFile> files = fileRepository.findByInvoiceIdOrderByPageOrderAscCreatedAtAsc(invoiceId);
        Map<String, TaxRate> taxRateMap = taxRateRepository.findAll().stream()
                .collect(Collectors.toMap(TaxRate::getCode, Function.identity()));
        AiExtractionResult latestAi = aiResultRepository.findFirstByInvoiceIdOrderByAttemptNoDesc(invoiceId).orElse(null);

        List<AlertCandidate> candidates = new ArrayList<>();

        // === LAYER 1: DETERMINISTIC RULES (RULE_L1) ===
        checkFileDuplicate(invoice, files, candidates);
        checkHardInvoiceDuplicate(invoice, candidates);
        checkBuyerTaxCode(invoice, company, candidates);
        checkSellerTaxCode(invoice, candidates);
        checkRequiredFieldsAndDates(invoice, items, candidates);
        checkFinancialMathAndTax(invoice, items, taxRateMap, roundingTolerance, candidates);

        // === LAYER 2: MASTER DATA & ANOMALY CROSS-CHECK (CROSS_AI_L2) ===
        Supplier linkedSupplier = resolveSupplier(invoice);
        checkSupplierRules(invoice, linkedSupplier, candidates);
        checkSoftDuplicate(invoice, roundingTolerance, candidates);
        checkHistoricalAmountAnomaly(invoice, linkedSupplier, candidates);
        checkAiConfidenceAndDiscrepancy(invoice, latestAi, roundingTolerance, candidates);

        int nextRunNo = alertRepository.findMaxRunNoByInvoiceId(invoiceId) + 1;
        reconcilePersistedAlerts(invoiceId, nextRunNo, candidates);

        auditService.record(
                "RECONCILIATION",
                invoiceId.toString(),
                "RUN_RECONCILIATION",
                false,
                actorId,
                actorRole,
                null,
                Map.of("runNo", nextRunNo, "triggeredCount", candidates.size()),
                null
        );

        return getInvoiceReconciliation(invoiceId);
    }

    @Transactional(readOnly = true)
    public InvoiceReconciliationResponse getInvoiceReconciliation(UUID invoiceId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        List<ReconciliationAlert> alerts = alertRepository.findByInvoiceIdOrderByCreatedAtDesc(invoiceId);
        int maxRunNo = alerts.stream().mapToInt(ReconciliationAlert::getRunNo).max().orElse(0);

        Map<UUID, String> userNames = loadUserNames(alerts);
        List<ReconciliationAlertResponse> alertDtos = alerts.stream()
                .map(a -> toAlertResponse(a, invoice, userNames))
                .toList();

        int critical = 0;
        int warning = 0;
        int info = 0;
        int openHardBlock = 0;
        int openSoftOverride = 0;

        for (ReconciliationAlert a : alerts) {
            if (a.getStatus() == AlertStatus.RESOLVED) continue;
            switch (a.getSeverity()) {
                case CRITICAL -> critical++;
                case WARNING -> warning++;
                case INFO -> info++;
            }
            if (a.getBlockingPolicy() == BlockingPolicy.HARD_BLOCK && a.getStatus() == AlertStatus.OPEN) {
                openHardBlock++;
            }
            if (a.getBlockingPolicy() == BlockingPolicy.SOFT_OVERRIDE && a.getStatus() == AlertStatus.OPEN) {
                openSoftOverride++;
            }
        }

        boolean canSubmit = openHardBlock == 0 && openSoftOverride == 0;
        return new InvoiceReconciliationResponse(
                invoiceId,
                maxRunNo,
                canSubmit,
                LAYER_3_LEGAL_NOTICE,
                new AlertSummaryCounts(critical, warning, info, openHardBlock, openSoftOverride),
                alertDtos
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<ReconciliationAlertResponse> listAlerts(
            AlertSeverity severity,
            AlertStatus status,
            ReconciliationLayer layer,
            BlockingPolicy blockingPolicy,
            String ruleCode,
            UUID invoiceId,
            String query,
            Pageable pageable
    ) {
        Specification<ReconciliationAlert> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (severity != null) predicates.add(cb.equal(root.get("severity"), severity));
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (layer != null) predicates.add(cb.equal(root.get("layer"), layer));
            if (blockingPolicy != null) predicates.add(cb.equal(root.get("blockingPolicy"), blockingPolicy));
            if (ruleCode != null && !ruleCode.isBlank()) {
                predicates.add(cb.equal(root.get("ruleCode"), ruleCode.trim()));
            }
            if (invoiceId != null) predicates.add(cb.equal(root.get("invoiceId"), invoiceId));
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("message")), pattern),
                        cb.like(cb.lower(root.get("ruleCode")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("fieldName"), "")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<ReconciliationAlert> page = alertRepository.findAll(spec, pageable);
        Set<UUID> invoiceIds = page.getContent().stream().map(ReconciliationAlert::getInvoiceId).collect(Collectors.toSet());
        Map<UUID, Invoice> invoiceMap = invoiceIds.isEmpty() ? Map.of()
                : invoiceRepository.findAllById(invoiceIds).stream().collect(Collectors.toMap(Invoice::getId, Function.identity()));
        Map<UUID, String> userNames = loadUserNames(page.getContent());

        List<ReconciliationAlertResponse> items = page.getContent().stream()
                .map(a -> toAlertResponse(a, invoiceMap.get(a.getInvoiceId()), userNames))
                .toList();

        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ReconciliationAlertResponse getAlertDetail(UUID alertId) {
        ReconciliationAlert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "ALERT_NOT_FOUND", "Không tìm thấy cảnh báo đối soát"));
        Invoice inv = invoiceRepository.findById(alert.getInvoiceId()).orElse(null);
        Map<UUID, String> userNames = loadUserNames(List.of(alert));
        return toAlertResponse(alert, inv, userNames);
    }

    @Transactional
    public ReconciliationAlertResponse handleAlert(
            UUID alertId,
            HandleAlertRequest req,
            UUID actorId,
            String actorRole
    ) {
        ReconciliationAlert alert = alertRepository.findById(alertId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "ALERT_NOT_FOUND", "Không tìm thấy cảnh báo đối soát"));

        if (alert.getStatus() == AlertStatus.RESOLVED) {
            throw new BusinessException(HttpStatus.CONFLICT, "ALERT_ALREADY_RESOLVED", "Cảnh báo đã được tự động khắc phục trước đó");
        }

        if (alert.getBlockingPolicy() == BlockingPolicy.HARD_BLOCK) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "HARD_BLOCK_CANNOT_OVERRIDE",
                    "Không thể bỏ qua (override) cảnh báo chặn cứng (HARD_BLOCK). Kế toán phải sửa dữ liệu gốc trên hóa đơn."
            );
        }

        String action = req.action().trim().toUpperCase(Locale.ROOT);
        String reason = req.reason() != null ? req.reason().trim() : "";

        AlertStatus prevStatus = alert.getStatus();
        if (alert.getBlockingPolicy() == BlockingPolicy.SOFT_OVERRIDE) {
            if (!"OVERRIDE".equals(action) && !"RESOLVE".equals(action)) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_ALERT_ACTION",
                        "Cảnh báo SOFT_OVERRIDE yêu cầu hành động OVERRIDE kèm lý do giải trình (≥ 10 ký tự)"
                );
            }
            if (reason.length() < 10) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "OVERRIDE_REASON_TOO_SHORT",
                        "Lý do giải trình cho cảnh báo SOFT_OVERRIDE phải có ít nhất 10 ký tự"
                );
            }
            alert.setStatus(AlertStatus.OVERRIDDEN);
            alert.setOverrideReason(reason);
        } else {
            // NON_BLOCKING -> ACKNOWLEDGE
            if (!"ACKNOWLEDGE".equals(action) && !"RESOLVE".equals(action)) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_ALERT_ACTION",
                        "Hành động hợp lệ cho cảnh báo này là ACKNOWLEDGE"
                );
            }
            alert.setStatus(AlertStatus.ACKNOWLEDGED);
            if (!reason.isBlank()) {
                alert.setOverrideReason(reason);
            }
        }

        alert.setHandledBy(actorId);
        alert.setHandledAt(Instant.now());
        ReconciliationAlert saved = alertRepository.saveAndFlush(alert);

        auditService.record(
                "RECONCILIATION_ALERT",
                saved.getId().toString(),
                "HANDLE_RECONCILIATION_ALERT",
                saved.getStatus() == AlertStatus.OVERRIDDEN,
                actorId,
                actorRole,
                prevStatus.name(),
                saved.getStatus().name(),
                saved.getOverrideReason()
        );

        Invoice inv = invoiceRepository.findById(saved.getInvoiceId()).orElse(null);
        Map<UUID, String> userNames = loadUserNames(List.of(saved));
        return toAlertResponse(saved, inv, userNames);
    }

    // ==================== LAYER 1 RULES ====================

    private void checkFileDuplicate(Invoice invoice, List<InvoiceFile> files, List<AlertCandidate> out) {
        for (InvoiceFile file : files) {
            List<InvoiceFile> others = fileRepository.findBySha256HashAndInvoiceIdNot(file.getSha256Hash(), invoice.getId());
            List<UUID> activeOtherInvoiceIds = others.stream()
                    .map(InvoiceFile::getInvoiceId)
                    .distinct()
                    .filter(otherId -> invoiceRepository.findById(otherId)
                            .map(inv -> inv.getProcessingStatus() != ProcessingStatus.VOIDED)
                            .orElse(false))
                    .toList();
            if (!activeOtherInvoiceIds.isEmpty()) {
                out.add(new AlertCandidate(
                        "REC_FILE_DUPLICATE",
                        ReconciliationLayer.RULE_L1,
                        AlertSeverity.CRITICAL,
                        BlockingPolicy.HARD_BLOCK,
                        "file",
                        "Tệp chứng từ '" + file.getOriginalFilename() + "' trùng mã băm SHA-256 với hóa đơn khác đang hoạt động.",
                        Map.of(
                                "fileName", file.getOriginalFilename(),
                                "sha256Hash", file.getSha256Hash(),
                                "duplicateInvoiceIds", activeOtherInvoiceIds.stream().map(UUID::toString).toList()
                        )
                ));
                break;
            }
        }
    }

    private void checkHardInvoiceDuplicate(Invoice invoice, List<AlertCandidate> out) {
        if (isBlank(invoice.getSellerTaxCode()) || isBlank(invoice.getInvoiceSeries()) || isBlank(invoice.getInvoiceNumber())) {
            return;
        }
        List<Invoice> duplicates = invoiceRepository
                .findBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNotAndIdNot(
                        invoice.getSellerTaxCode(),
                        invoice.getInvoiceSeries(),
                        invoice.getInvoiceNumber(),
                        ProcessingStatus.VOIDED,
                        invoice.getId()
                );
        if (!duplicates.isEmpty()) {
            out.add(new AlertCandidate(
                    "REC_INVOICE_DUPLICATE",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "invoiceNumber",
                    "Trùng chắc chắn hóa đơn (Hard Duplicate): cùng MST người bán (" + invoice.getSellerTaxCode()
                            + "), Ký hiệu (" + invoice.getInvoiceSeries() + ") và Số hóa đơn (" + invoice.getInvoiceNumber() + ").",
                    Map.of(
                            "sellerTaxCode", invoice.getSellerTaxCode(),
                            "invoiceSeries", invoice.getInvoiceSeries(),
                            "invoiceNumber", invoice.getInvoiceNumber(),
                            "duplicateInvoiceIds", duplicates.stream().map(i -> i.getId().toString()).toList()
                    )
            ));
        }
    }

    private void checkBuyerTaxCode(Invoice invoice, CompanyProfile company, List<AlertCandidate> out) {
        if (company == null || isBlank(company.getTaxCode()) || "0000000000".equals(company.getTaxCode().trim())) {
            return;
        }
        String expected = company.getTaxCode().trim();
        String actual = invoice.getBuyerTaxCode() != null ? invoice.getBuyerTaxCode().trim() : "";
        if (!expected.equals(actual)) {
            out.add(new AlertCandidate(
                    "REC_BUYER_TAX_CODE_MISMATCH",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "buyerTaxCode",
                    "Mã số thuế người mua trên hóa đơn (" + (actual.isEmpty() ? "trống" : actual)
                            + ") không khớp MST công ty (" + expected + ").",
                    Map.of("expected", expected, "actual", actual)
            ));
        }
    }

    private void checkSellerTaxCode(Invoice invoice, List<AlertCandidate> out) {
        String sellerTax = invoice.getSellerTaxCode() != null ? invoice.getSellerTaxCode().trim() : "";
        if (sellerTax.isEmpty() || !VN_TAX_CODE_PATTERN.matcher(sellerTax).matches()) {
            out.add(new AlertCandidate(
                    "REC_SELLER_TAX_CODE_INVALID",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "sellerTaxCode",
                    sellerTax.isEmpty()
                            ? "Thiếu mã số thuế người bán trên hóa đơn."
                            : "Mã số thuế người bán (" + sellerTax + ") sai định dạng chuẩn Việt Nam (10 số hoặc 10-3 số).",
                    Map.of("expected", "10 số hoặc 10-3 số", "actual", sellerTax)
            ));
        }
    }

    private void checkRequiredFieldsAndDates(Invoice invoice, List<InvoiceItem> items, List<AlertCandidate> out) {
        List<String> missing = new ArrayList<>();
        if (isBlank(invoice.getInvoiceSeries())) missing.add("Ký hiệu hóa đơn");
        if (isBlank(invoice.getInvoiceNumber())) missing.add("Số hóa đơn");
        if (invoice.getIssueDate() == null) missing.add("Ngày lập hóa đơn");
        if (invoice.getDueDate() == null) missing.add("Ngày đến hạn");
        if (items.isEmpty()) missing.add("Danh sách dòng hàng hóa/dịch vụ");

        if (!missing.isEmpty()) {
            out.add(new AlertCandidate(
                    "REC_REQUIRED_FIELDS_MISSING",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "header",
                    "Thiếu thông tin bắt buộc trên hóa đơn: " + String.join(", ", missing) + ".",
                    Map.of("missingFields", missing)
            ));
        }

        if (invoice.getIssueDate() != null && invoice.getIssueDate().isAfter(LocalDate.now())) {
            out.add(new AlertCandidate(
                    "REC_DATE_INVALID",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "issueDate",
                    "Ngày lập hóa đơn (" + invoice.getIssueDate() + ") lớn hơn ngày hiện tại.",
                    Map.of("expected", "<= " + LocalDate.now(), "actual", invoice.getIssueDate().toString())
            ));
        } else if (invoice.getIssueDate() != null && invoice.getDueDate() != null
                && invoice.getDueDate().isBefore(invoice.getIssueDate())) {
            out.add(new AlertCandidate(
                    "REC_DATE_INVALID",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "dueDate",
                    "Ngày đến hạn (" + invoice.getDueDate() + ") nhỏ hơn ngày lập hóa đơn (" + invoice.getIssueDate() + ").",
                    Map.of("expected", ">= " + invoice.getIssueDate(), "actual", invoice.getDueDate().toString())
            ));
        }
    }

    private void checkFinancialMathAndTax(
            Invoice invoice,
            List<InvoiceItem> items,
            Map<String, TaxRate> taxRateMap,
            BigDecimal tolerance,
            List<AlertCandidate> out
    ) {
        if (items.isEmpty()) return;

        BigDecimal recomputedSubtotal = BigDecimal.ZERO;
        BigDecimal recomputedVat = BigDecimal.ZERO;
        List<String> invalidRates = new ArrayList<>();

        for (InvoiceItem item : items) {
            TaxRate rate = taxRateMap.get(item.getTaxRateCode());
            if (rate == null || !rate.isActive()) {
                invalidRates.add(item.getTaxRateCode());
                continue;
            }
            BigDecimal expectedLineSub = item.getLineSubtotal();
            if (item.getQuantity() != null && item.getUnitPrice() != null) {
                BigDecimal discount = item.getDiscountAmount() != null ? item.getDiscountAmount() : BigDecimal.ZERO;
                expectedLineSub = item.getQuantity().multiply(item.getUnitPrice())
                        .setScale(2, RoundingMode.HALF_UP)
                        .subtract(discount)
                        .setScale(2, RoundingMode.HALF_UP);
            }
            BigDecimal expectedLineVat = rate.isTaxable()
                    ? expectedLineSub.multiply(rate.getRatePercent()).divide(HUNDRED, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            recomputedSubtotal = recomputedSubtotal.add(expectedLineSub);
            recomputedVat = recomputedVat.add(expectedLineVat);
        }

        if (!invalidRates.isEmpty()) {
            out.add(new AlertCandidate(
                    "REC_TAX_RATE_INVALID",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.HARD_BLOCK,
                    "taxRateCode",
                    "Hóa đơn chứa mã thuế suất không hợp lệ hoặc đã ngừng áp dụng: " + String.join(", ", invalidRates) + ".",
                    Map.of("invalidTaxRates", invalidRates)
            ));
        }

        BigDecimal invDiscount = invoice.getInvoiceDiscountAmount() != null ? invoice.getInvoiceDiscountAmount() : BigDecimal.ZERO;
        BigDecimal otherFees = invoice.getOtherFeesAmount() != null ? invoice.getOtherFeesAmount() : BigDecimal.ZERO;
        BigDecimal expectedSubtotal = recomputedSubtotal.subtract(invDiscount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal expectedVat = recomputedVat.setScale(2, RoundingMode.HALF_UP);
        BigDecimal expectedTotal = expectedSubtotal.add(expectedVat).add(otherFees).setScale(2, RoundingMode.HALF_UP);

        BigDecimal actualSubtotal = invoice.getSubtotal() != null ? invoice.getSubtotal() : BigDecimal.ZERO;
        BigDecimal actualVat = invoice.getVatAmount() != null ? invoice.getVatAmount() : BigDecimal.ZERO;
        BigDecimal actualTotal = invoice.getTotalAmount() != null ? invoice.getTotalAmount() : BigDecimal.ZERO;

        BigDecimal subDiff = actualSubtotal.subtract(expectedSubtotal).abs();
        BigDecimal vatDiff = actualVat.subtract(expectedVat).abs();
        BigDecimal totalDiff = actualTotal.subtract(expectedTotal).abs();

        if (vatDiff.compareTo(tolerance) > 0) {
            out.add(new AlertCandidate(
                    "REC_VAT_MISMATCH",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.SOFT_OVERRIDE,
                    "vatAmount",
                    "Tiền thuế GTGT trên hóa đơn (" + actualVat.toPlainString() + " VND) lệch "
                            + vatDiff.toPlainString() + " VND so với tính toán từ dòng hàng (" + expectedVat.toPlainString() + " VND).",
                    Map.of("expected", expectedVat, "actual", actualVat, "difference", vatDiff, "toleranceVnd", tolerance)
            ));
        }

        if (totalDiff.compareTo(tolerance) > 0 || subDiff.compareTo(tolerance) > 0) {
            out.add(new AlertCandidate(
                    "REC_TOTAL_MISMATCH",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.SOFT_OVERRIDE,
                    "totalAmount",
                    "Tổng tiền thanh toán (" + actualTotal.toPlainString() + " VND) lệch "
                            + totalDiff.toPlainString() + " VND so với công thức dòng hàng + thuế (" + expectedTotal.toPlainString() + " VND).",
                    Map.of("expected", expectedTotal, "actual", actualTotal, "difference", totalDiff, "toleranceVnd", tolerance)
            ));
        } else if (totalDiff.compareTo(BigDecimal.ZERO) > 0 || vatDiff.compareTo(BigDecimal.ZERO) > 0 || subDiff.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal maxDiff = totalDiff.max(vatDiff).max(subDiff);
            out.add(new AlertCandidate(
                    "REC_ROUNDING_TOLERANCE",
                    ReconciliationLayer.RULE_L1,
                    AlertSeverity.INFO,
                    BlockingPolicy.NON_BLOCKING,
                    "totalAmount",
                    "Chênh lệch làm tròn " + maxDiff.toPlainString() + " VND nằm trong ngưỡng dung sai cho phép (≤ " + tolerance.toPlainString() + " VND).",
                    Map.of("expected", expectedTotal, "actual", actualTotal, "difference", maxDiff, "toleranceVnd", tolerance)
            ));
        }
    }

    // ==================== LAYER 2 RULES ====================

    private Supplier resolveSupplier(Invoice invoice) {
        if (invoice.getSupplierId() != null) {
            return supplierRepository.findById(invoice.getSupplierId()).orElse(null);
        }
        if (!isBlank(invoice.getSellerTaxCode())) {
            String normalized = invoice.getSellerTaxCode().trim().replaceAll("[\\s-]", "");
            return supplierRepository.findFirstByNormalizedTaxCode(normalized).orElse(null);
        }
        return null;
    }

    private void checkSupplierRules(Invoice invoice, Supplier supplier, List<AlertCandidate> out) {
        if (supplier == null) {
            out.add(new AlertCandidate(
                    "REC_SUPPLIER_NOT_FOUND",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "supplierId",
                    "Chưa tìm thấy Nhà cung cấp khớp MST (" + Objects.toString(invoice.getSellerTaxCode(), "trống")
                            + ") trong danh mục hệ thống. Vui lòng tạo hoặc liên kết NCC.",
                    Map.of("sellerTaxCode", Objects.toString(invoice.getSellerTaxCode(), ""))
            ));
            return;
        }

        if (supplier.getStatus() == SupplierStatus.BLACKLISTED || supplier.getStatus() == SupplierStatus.INACTIVE) {
            out.add(new AlertCandidate(
                    "REC_SUPPLIER_STATUS_BLOCKED",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.CRITICAL,
                    BlockingPolicy.SOFT_OVERRIDE,
                    "supplierId",
                    "Nhà cung cấp '" + supplier.getName() + "' đang ở trạng thái " + supplier.getStatus() + " (hạn chế/ngừng giao dịch).",
                    Map.of("supplierId", supplier.getId().toString(), "supplierStatus", supplier.getStatus().name())
            ));
        } else if (supplier.getStatus() == SupplierStatus.SUSPENDED) {
            out.add(new AlertCandidate(
                    "REC_SUPPLIER_STATUS_SUSPENDED",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "supplierId",
                    "Nhà cung cấp '" + supplier.getName() + "' đang ở trạng thái tạm ngừng (SUSPENDED).",
                    Map.of("supplierId", supplier.getId().toString(), "supplierStatus", supplier.getStatus().name())
            ));
        }

        // Cross-check seller tax code & name against supplier profile
        if (!isBlank(invoice.getSellerTaxCode()) && !supplier.getTaxCode().equalsIgnoreCase(invoice.getSellerTaxCode().trim())) {
            out.add(new AlertCandidate(
                    "REC_SUPPLIER_TAX_MISMATCH",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "sellerTaxCode",
                    "MST người bán trên hóa đơn (" + invoice.getSellerTaxCode() + ") khác với MST hồ sơ NCC (" + supplier.getTaxCode() + ").",
                    Map.of("expected", supplier.getTaxCode(), "actual", invoice.getSellerTaxCode())
            ));
        }

        if (!isBlank(invoice.getSellerNameRaw()) && !supplier.getName().equalsIgnoreCase(invoice.getSellerNameRaw().trim())) {
            out.add(new AlertCandidate(
                    "REC_SUPPLIER_PROFILE_MISMATCH",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "sellerNameRaw",
                    "Tên người bán trên hóa đơn ('" + invoice.getSellerNameRaw() + "') khác tên hồ sơ NCC ('" + supplier.getName() + "').",
                    Map.of("expected", supplier.getName(), "actual", invoice.getSellerNameRaw())
            ));
        }

        // Cross-check bank account against verified supplier bank accounts
        if (!isBlank(invoice.getSellerBankAccountRaw())) {
            String rawAcc = invoice.getSellerBankAccountRaw().trim().replaceAll("\\s+", "");
            List<SupplierBankAccount> accounts = bankAccountRepository.findBySupplierIdOrderByDefaultAccountDescCreatedAtDesc(supplier.getId());
            boolean matchedVerified = accounts.stream()
                    .filter(a -> a.getVerificationStatus() == BankVerificationStatus.VERIFIED)
                    .anyMatch(a -> a.getAccountNumber().replaceAll("\\s+", "").equalsIgnoreCase(rawAcc));
            if (!matchedVerified) {
                out.add(new AlertCandidate(
                        "REC_SUPPLIER_BANK_UNVERIFIED",
                        ReconciliationLayer.CROSS_AI_L2,
                        AlertSeverity.WARNING,
                        BlockingPolicy.NON_BLOCKING,
                        "sellerBankAccountRaw",
                        "Số tài khoản '" + invoice.getSellerBankAccountRaw() + "' trên hóa đơn chưa nằm trong danh sách STK đã xác minh (VERIFIED) của NCC.",
                        Map.of("actual", invoice.getSellerBankAccountRaw(), "supplierId", supplier.getId().toString())
                ));
            }
        }
    }

    private void checkSoftDuplicate(Invoice invoice, BigDecimal tolerance, List<AlertCandidate> out) {
        if (isBlank(invoice.getSellerTaxCode()) || invoice.getIssueDate() == null
                || invoice.getTotalAmount() == null || invoice.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        List<Invoice> sameDateSameSeller = invoiceRepository.findBySellerTaxCodeAndIssueDateAndProcessingStatusNotAndIdNot(
                invoice.getSellerTaxCode(),
                invoice.getIssueDate(),
                ProcessingStatus.VOIDED,
                invoice.getId()
        );
        List<Invoice> softMatches = sameDateSameSeller.stream()
                .filter(other -> {
                    // Exclude hard duplicates already caught by Layer 1
                    boolean sameNumber = Objects.equals(invoice.getInvoiceSeries(), other.getInvoiceSeries())
                            && Objects.equals(invoice.getInvoiceNumber(), other.getInvoiceNumber())
                            && !isBlank(invoice.getInvoiceNumber());
                    if (sameNumber) return false;
                    BigDecimal otherTotal = other.getTotalAmount() != null ? other.getTotalAmount() : BigDecimal.ZERO;
                    return invoice.getTotalAmount().subtract(otherTotal).abs().compareTo(tolerance) <= 0;
                })
                .toList();

        if (!softMatches.isEmpty()) {
            out.add(new AlertCandidate(
                    "REC_SOFT_DUPLICATE",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "totalAmount",
                    "Nghi ngờ trùng bán phần (Soft Duplicate): tồn tại " + softMatches.size()
                            + " hóa đơn khác cùng MST người bán, cùng ngày lập (" + invoice.getIssueDate()
                            + ") và cùng tổng tiền (" + invoice.getTotalAmount().toPlainString() + " VND).",
                    Map.of(
                            "sellerTaxCode", invoice.getSellerTaxCode(),
                            "issueDate", invoice.getIssueDate().toString(),
                            "totalAmount", invoice.getTotalAmount(),
                            "suspectedInvoiceIds", softMatches.stream().map(i -> i.getId().toString()).toList()
                    )
            ));
        }
    }

    private void checkHistoricalAmountAnomaly(Invoice invoice, Supplier supplier, List<AlertCandidate> out) {
        if (supplier == null || invoice.getTotalAmount() == null || invoice.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        long histCount = invoiceRepository.countBySupplierIdAndIdNotAndProcessingStatusNotAndTotalAmountGreaterThan(
                supplier.getId(), invoice.getId(), ProcessingStatus.VOIDED, BigDecimal.ZERO
        );
        if (histCount < 2) return;

        BigDecimal avg = invoiceRepository.findAverageTotalAmountBySupplierIdExcluding(
                supplier.getId(), invoice.getId(), ProcessingStatus.VOIDED
        );
        if (avg != null && avg.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal threshold = avg.multiply(ANOMALY_MULTIPLIER).setScale(2, RoundingMode.HALF_UP);
            if (invoice.getTotalAmount().compareTo(threshold) > 0) {
                BigDecimal ratio = invoice.getTotalAmount().divide(avg, 2, RoundingMode.HALF_UP);
                out.add(new AlertCandidate(
                        "REC_AMOUNT_ANOMALY_HISTORICAL",
                        ReconciliationLayer.CROSS_AI_L2,
                        AlertSeverity.WARNING,
                        BlockingPolicy.NON_BLOCKING,
                        "totalAmount",
                        "Giá trị hóa đơn (" + invoice.getTotalAmount().toPlainString() + " VND) cao gấp "
                                + ratio.toPlainString() + " lần mức trung bình lịch sử NCC (" + avg.setScale(0, RoundingMode.HALF_UP).toPlainString() + " VND).",
                        Map.of("historicalAvg", avg.setScale(2, RoundingMode.HALF_UP), "actual", invoice.getTotalAmount(), "ratio", ratio)
                ));
            }
        }
    }

    private void checkAiConfidenceAndDiscrepancy(
            Invoice invoice,
            AiExtractionResult latestAi,
            BigDecimal tolerance,
            List<AlertCandidate> out
    ) {
        if (latestAi == null) return;

        Map<String, ConfidenceEntry> confidenceMap = parseConfidenceMap(latestAi.getConfidenceMap());
        List<String> lowConfFields = new ArrayList<>();
        for (String field : CRITICAL_AI_FIELDS) {
            ConfidenceEntry entry = confidenceMap.get(field);
            if (entry != null && entry.score() != null && entry.score().compareTo(CRITICAL_CONFIDENCE_THRESHOLD) < 0) {
                lowConfFields.add(field + " (" + entry.score().multiply(HUNDRED).setScale(0, RoundingMode.HALF_UP) + "%)");
            }
        }
        if (!lowConfFields.isEmpty()) {
            out.add(new AlertCandidate(
                    "REC_AI_LOW_CONFIDENCE",
                    ReconciliationLayer.CROSS_AI_L2,
                    AlertSeverity.WARNING,
                    BlockingPolicy.NON_BLOCKING,
                    "aiConfidence",
                    "Độ tin cậy AI dưới 85% ở các trường trọng yếu: " + String.join(", ", lowConfFields) + ". Đề nghị kế toán kiểm tra kỹ chứng từ gốc.",
                    Map.of("lowConfidenceFields", lowConfFields, "threshold", CRITICAL_CONFIDENCE_THRESHOLD)
            ));
        }

        ExtractedInvoiceData extracted = parseExtracted(latestAi.getNormalizedJson());
        if (extracted != null && extracted.totalAmount() != null && invoice.getTotalAmount() != null
                && invoice.getTotalAmount().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal diff = invoice.getTotalAmount().subtract(extracted.totalAmount()).abs();
            if (diff.compareTo(tolerance) > 0) {
                out.add(new AlertCandidate(
                        "REC_AI_VS_CONFIRMED_DIFF",
                        ReconciliationLayer.CROSS_AI_L2,
                        AlertSeverity.INFO,
                        BlockingPolicy.NON_BLOCKING,
                        "totalAmount",
                        "Tổng tiền trên hóa đơn (" + invoice.getTotalAmount().toPlainString() + " VND) khác số liệu AI đề xuất ("
                                + extracted.totalAmount().toPlainString() + " VND) một khoản " + diff.toPlainString() + " VND.",
                        Map.of("aiSuggested", extracted.totalAmount(), "confirmed", invoice.getTotalAmount(), "difference", diff)
                ));
            }
        }
    }

    // ==================== ALERT DEDUPLICATION ====================

    private void reconcilePersistedAlerts(UUID invoiceId, int runNo, List<AlertCandidate> candidates) {
        List<ReconciliationAlert> existing = alertRepository.findByInvoiceIdOrderByCreatedAtDesc(invoiceId);
        Map<String, ReconciliationAlert> activeByKey = new LinkedHashMap<>();
        for (ReconciliationAlert a : existing) {
            if (a.getStatus() != AlertStatus.RESOLVED) {
                activeByKey.putIfAbsent(alertKey(a.getRuleCode(), a.getFieldName()), a);
            }
        }

        Set<String> triggeredKeys = candidates.stream()
                .map(c -> alertKey(c.ruleCode(), c.fieldName()))
                .collect(Collectors.toSet());

        // Auto-resolve previously OPEN alerts that are no longer triggered
        for (Map.Entry<String, ReconciliationAlert> entry : activeByKey.entrySet()) {
            if (!triggeredKeys.contains(entry.getKey())) {
                ReconciliationAlert stale = entry.getValue();
                stale.setStatus(AlertStatus.RESOLVED);
                stale.setHandledAt(Instant.now());
                alertRepository.save(stale);
            }
        }

        // Upsert triggered alerts without creating duplicates
        for (AlertCandidate c : candidates) {
            String key = alertKey(c.ruleCode(), c.fieldName());
            String newDetailsJson = toJson(c.details());
            ReconciliationAlert existingAlert = activeByKey.get(key);
            if (existingAlert != null) {
                boolean detailsChanged = !Objects.equals(existingAlert.getDetailsJson(), newDetailsJson);
                existingAlert.setRunNo(runNo);
                existingAlert.setSeverity(c.severity());
                existingAlert.setBlockingPolicy(c.blockingPolicy());
                existingAlert.setMessage(c.message());
                existingAlert.setDetailsJson(newDetailsJson);
                if (detailsChanged && existingAlert.getStatus() != AlertStatus.OPEN) {
                    existingAlert.setStatus(AlertStatus.OPEN);
                    existingAlert.setOverrideReason(null);
                    existingAlert.setHandledBy(null);
                    existingAlert.setHandledAt(null);
                }
                alertRepository.save(existingAlert);
            } else {
                ReconciliationAlert alert = new ReconciliationAlert();
                alert.setInvoiceId(invoiceId);
                alert.setRunNo(runNo);
                alert.setRuleCode(c.ruleCode());
                alert.setLayer(c.layer());
                alert.setSeverity(c.severity());
                alert.setBlockingPolicy(c.blockingPolicy());
                alert.setFieldName(c.fieldName());
                alert.setMessage(c.message());
                alert.setDetailsJson(newDetailsJson);
                alert.setStatus(AlertStatus.OPEN);
                alertRepository.save(alert);
            }
        }
        alertRepository.flush();
    }

    // ==================== HELPERS ====================

    private BigDecimal resolveRoundingTolerance() {
        return configRepository.findById("rounding_tolerance_vnd")
                .map(SystemConfiguration::getConfigValue)
                .map(v -> {
                    try {
                        return new BigDecimal(v.trim());
                    } catch (NumberFormatException ex) {
                        return new BigDecimal("5");
                    }
                })
                .orElse(new BigDecimal("5"));
    }

    private ReconciliationAlertResponse toAlertResponse(
            ReconciliationAlert a,
            Invoice inv,
            Map<UUID, String> userNames
    ) {
        return new ReconciliationAlertResponse(
                a.getId(),
                a.getInvoiceId(),
                inv != null ? inv.getInvoiceSeries() : null,
                inv != null ? inv.getInvoiceNumber() : null,
                inv != null ? inv.getSellerNameRaw() : null,
                inv != null ? inv.getIssueDate() : null,
                inv != null ? inv.getTotalAmount() : null,
                a.getRunNo(),
                a.getRuleCode(),
                a.getLayer(),
                a.getSeverity(),
                a.getBlockingPolicy(),
                a.getFieldName(),
                a.getStatus(),
                a.getMessage(),
                parseDetails(a.getDetailsJson()),
                a.getOverrideReason(),
                a.getHandledBy(),
                a.getHandledBy() != null ? userNames.getOrDefault(a.getHandledBy(), "Hệ thống") : null,
                a.getHandledAt(),
                a.getCreatedAt()
        );
    }

    private Map<UUID, String> loadUserNames(List<ReconciliationAlert> alerts) {
        Set<UUID> ids = alerts.stream().map(ReconciliationAlert::getHandledBy).filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        return userRepository.findAllById(ids).stream().collect(Collectors.toMap(User::getId, User::getFullName));
    }

    private Map<String, Object> parseDetails(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return Map.of();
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

    private ExtractedInvoiceData parseExtracted(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return objectMapper.readValue(json, ExtractedInvoiceData.class);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }

    private String alertKey(String ruleCode, String fieldName) {
        return ruleCode + "::" + Objects.toString(fieldName, "");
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

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private record AlertCandidate(
            String ruleCode,
            ReconciliationLayer layer,
            AlertSeverity severity,
            BlockingPolicy blockingPolicy,
            String fieldName,
            String message,
            Map<String, Object> details
    ) {
    }
}
