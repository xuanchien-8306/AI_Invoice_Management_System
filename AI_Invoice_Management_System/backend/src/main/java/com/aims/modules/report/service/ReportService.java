package com.aims.modules.report.service;

import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.ai.repository.AiUsageLogRepository;
import com.aims.modules.invoice.dto.InvoiceDtos;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.InvoiceTaxSummary;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.reconciliation.entity.AlertSeverity;
import com.aims.modules.invoice.reconciliation.entity.AlertStatus;
import com.aims.modules.invoice.reconciliation.entity.ReconciliationAlert;
import com.aims.modules.invoice.reconciliation.repository.ReconciliationAlertRepository;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.invoice.repository.InvoiceTaxSummaryRepository;
import com.aims.modules.report.dto.ReportDtos.*;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ReportService {

    private final InvoiceRepository invoiceRepository;
    private final InvoiceTaxSummaryRepository taxSummaryRepository;
    private final SupplierRepository supplierRepository;
    private final ExpenseCategoryRepository categoryRepository;
    private final TaxRateRepository taxRateRepository;
    private final ReconciliationAlertRepository alertRepository;
    private final UserRepository userRepository;
    private final AiUsageLogRepository aiUsageLogRepository;

    public ReportService(
            InvoiceRepository invoiceRepository,
            InvoiceTaxSummaryRepository taxSummaryRepository,
            SupplierRepository supplierRepository,
            ExpenseCategoryRepository categoryRepository,
            TaxRateRepository taxRateRepository,
            ReconciliationAlertRepository alertRepository,
            UserRepository userRepository,
            AiUsageLogRepository aiUsageLogRepository
    ) {
        this.invoiceRepository = invoiceRepository;
        this.taxSummaryRepository = taxSummaryRepository;
        this.supplierRepository = supplierRepository;
        this.categoryRepository = categoryRepository;
        this.taxRateRepository = taxRateRepository;
        this.alertRepository = alertRepository;
        this.userRepository = userRepository;
        this.aiUsageLogRepository = aiUsageLogRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboardSummary(UserRole role, LocalDate fromDate, LocalDate toDate) {
        Instant monthStart = LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        long aiCallsThisMonth = aiUsageLogRepository.countByCreatedAtGreaterThanEqual(monthStart);
        long aiFailedThisMonth = aiUsageLogRepository.findAll().stream()
                .filter(l -> !l.getCreatedAt().isBefore(monthStart) && !l.isSuccess())
                .count();
        long totalUsers = userRepository.count();
        long activeUsers = userRepository.findAll().stream().filter(u -> u.getStatus() == UserStatus.ACTIVE).count();
        long totalSuppliers = supplierRepository.count();

        SystemMetrics systemMetrics = new SystemMetrics(
                totalUsers, activeUsers, totalSuppliers, aiCallsThisMonth, aiFailedThisMonth
        );

        // Per SRS [986]: ADMIN views System & AI monitoring dashboard (not detailed financial figures)
        if (role == UserRole.ADMIN) {
            List<ReconciliationAlert> openAlerts = alertRepository.findAll().stream()
                    .filter(a -> a.getStatus() == AlertStatus.OPEN)
                    .toList();
            long criticalOpen = openAlerts.stream().filter(a -> a.getSeverity() == AlertSeverity.CRITICAL).count();
            long totalActiveInvoices = invoiceRepository.findAll().stream()
                    .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                    .count();
            return new DashboardSummaryResponse(
                    "SYSTEM",
                    fromDate,
                    toDate,
                    totalActiveInvoices,
                    BigDecimal.ZERO,
                    0,
                    0,
                    0,
                    BigDecimal.ZERO,
                    BigDecimal.ZERO,
                    0,
                    BigDecimal.ZERO,
                    openAlerts.size(),
                    criticalOpen,
                    systemMetrics,
                    List.of(),
                    List.of(),
                    List.of(),
                    List.of()
            );
        }

        // FINANCIAL scope for ACCOUNTANT & MANAGER
        List<Invoice> activeInvoices = invoiceRepository.findAll().stream()
                .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                .filter(i -> matchesDateRange(effectiveDate(i), fromDate, toDate))
                .toList();

        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal totalPaid = BigDecimal.ZERO;
        BigDecimal totalUnpaid = BigDecimal.ZERO;
        BigDecimal overdueAmount = BigDecimal.ZERO;
        long needsReview = 0;
        long pendingApproval = 0;
        long approved = 0;
        long overdueCount = 0;

        Map<YearMonth, BigDecimal[]> monthlyMap = new LinkedHashMap<>();
        Map<YearMonth, Long> monthlyCount = new LinkedHashMap<>();
        Map<ProcessingStatus, Long> procCounts = new LinkedHashMap<>();
        Map<PaymentStatus, BigDecimal> payAmounts = new LinkedHashMap<>();
        Map<PaymentStatus, Long> payCounts = new LinkedHashMap<>();
        Map<UUID, BigDecimal[]> supTotals = new LinkedHashMap<>();
        Map<UUID, Long> supCounts = new LinkedHashMap<>();

        for (Invoice inv : activeInvoices) {
            BigDecimal tot = nz(inv.getTotalAmount());
            BigDecimal paid = nz(inv.getPaidAmount());
            BigDecimal rem = nz(inv.getRemainingAmount());

            totalAmount = totalAmount.add(tot);
            totalPaid = totalPaid.add(paid);
            if (inv.getApprovalStatus() != ApprovalStatus.REJECTED) {
                totalUnpaid = totalUnpaid.add(rem);
            }

            if (inv.getProcessingStatus() == ProcessingStatus.UPLOADED
                    || inv.getProcessingStatus() == ProcessingStatus.NEEDS_REVIEW
                    || inv.getProcessingStatus() == ProcessingStatus.AI_FAILED) {
                needsReview++;
            }
            if (inv.getApprovalStatus() == ApprovalStatus.PENDING_APPROVAL) pendingApproval++;
            if (inv.getApprovalStatus() == ApprovalStatus.APPROVED) approved++;

            if (InvoiceDtos.computeIsOverdue(inv)) {
                overdueCount++;
                overdueAmount = overdueAmount.add(rem);
            }

            LocalDate d = effectiveDate(inv);
            YearMonth ym = YearMonth.from(d);
            monthlyMap.compute(ym, (k, v) -> v == null ? new BigDecimal[]{tot, paid} : new BigDecimal[]{v[0].add(tot), v[1].add(paid)});
            monthlyCount.merge(ym, 1L, Long::sum);

            procCounts.merge(inv.getProcessingStatus(), 1L, Long::sum);
            payCounts.merge(inv.getPaymentStatus(), 1L, Long::sum);
            payAmounts.merge(inv.getPaymentStatus(), tot, BigDecimal::add);

            if (inv.getSupplierId() != null) {
                supTotals.compute(inv.getSupplierId(), (k, v) -> v == null ? new BigDecimal[]{tot, rem} : new BigDecimal[]{v[0].add(tot), v[1].add(rem)});
                supCounts.merge(inv.getSupplierId(), 1L, Long::sum);
            }
        }

        List<ReconciliationAlert> openAlerts = alertRepository.findAll().stream()
                .filter(a -> a.getStatus() == AlertStatus.OPEN)
                .toList();
        long criticalOpen = openAlerts.stream().filter(a -> a.getSeverity() == AlertSeverity.CRITICAL).count();

        List<MonthlySeriesPoint> monthlySeries = monthlyMap.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new MonthlySeriesPoint(
                        e.getKey().toString(),
                        monthlyCount.getOrDefault(e.getKey(), 0L),
                        e.getValue()[0],
                        e.getValue()[1]
                ))
                .toList();

        List<StatusCountPoint> processingBreakdown = procCounts.entrySet().stream()
                .map(e -> new StatusCountPoint(e.getKey().name(), e.getValue(), BigDecimal.ZERO))
                .toList();

        List<StatusCountPoint> paymentBreakdown = payCounts.entrySet().stream()
                .map(e -> new StatusCountPoint(e.getKey().name(), e.getValue(), payAmounts.getOrDefault(e.getKey(), BigDecimal.ZERO)))
                .toList();

        Map<UUID, String> supplierNames = supTotals.isEmpty() ? Map.of()
                : supplierRepository.findAllById(supTotals.keySet()).stream()
                .collect(Collectors.toMap(Supplier::getId, Supplier::getName));

        List<TopSupplierPoint> topSuppliers = supTotals.entrySet().stream()
                .sorted((a, b) -> b.getValue()[0].compareTo(a.getValue()[0]))
                .limit(5)
                .map(e -> new TopSupplierPoint(
                        e.getKey(),
                        supplierNames.getOrDefault(e.getKey(), "NCC #" + e.getKey().toString().substring(0, 6)),
                        supCounts.getOrDefault(e.getKey(), 0L),
                        e.getValue()[0],
                        e.getValue()[1]
                ))
                .toList();

        return new DashboardSummaryResponse(
                "FINANCIAL",
                fromDate,
                toDate,
                activeInvoices.size(),
                totalAmount,
                needsReview,
                pendingApproval,
                approved,
                totalPaid,
                totalUnpaid,
                overdueCount,
                overdueAmount,
                openAlerts.size(),
                criticalOpen,
                systemMetrics,
                monthlySeries,
                processingBreakdown,
                paymentBreakdown,
                topSuppliers
        );
    }

    // ==================== 1. AP AGING ====================

    @Transactional(readOnly = true)
    public ApAgingReportResponse getApAgingReport(UUID supplierId, String agingBucket, LocalDate asOfDate) {
        LocalDate refDate = asOfDate != null ? asOfDate : LocalDate.now();
        List<Invoice> candidates = invoiceRepository.findAll().stream()
                .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                .filter(i -> i.getApprovalStatus() != ApprovalStatus.REJECTED)
                .filter(i -> nz(i.getRemainingAmount()).compareTo(BigDecimal.ZERO) > 0)
                .filter(i -> supplierId == null || supplierId.equals(i.getSupplierId()))
                .toList();

        Map<UUID, String> supplierNames = loadSupplierNames(candidates);

        BigDecimal notDueAmt = BigDecimal.ZERO, d1To15Amt = BigDecimal.ZERO, d16To30Amt = BigDecimal.ZERO, over30Amt = BigDecimal.ZERO, noDueAmt = BigDecimal.ZERO;
        long notDueCnt = 0, d1To15Cnt = 0, d16To30Cnt = 0, over30Cnt = 0, noDueCnt = 0;

        List<ApAgingItem> items = new ArrayList<>();
        for (Invoice inv : candidates) {
            BigDecimal rem = nz(inv.getRemainingAmount());
            long overdueDays = 0;
            String bucket;
            if (inv.getDueDate() == null) {
                bucket = "NO_DUE_DATE";
                noDueAmt = noDueAmt.add(rem);
                noDueCnt++;
            } else if (!inv.getDueDate().isBefore(refDate)) {
                bucket = "NOT_DUE";
                notDueAmt = notDueAmt.add(rem);
                notDueCnt++;
            } else {
                overdueDays = ChronoUnit.DAYS.between(inv.getDueDate(), refDate);
                if (overdueDays <= 15) {
                    bucket = "OVERDUE_1_15";
                    d1To15Amt = d1To15Amt.add(rem);
                    d1To15Cnt++;
                } else if (overdueDays <= 30) {
                    bucket = "OVERDUE_16_30";
                    d16To30Amt = d16To30Amt.add(rem);
                    d16To30Cnt++;
                } else {
                    bucket = "OVERDUE_OVER_30";
                    over30Amt = over30Amt.add(rem);
                    over30Cnt++;
                }
            }

            if (agingBucket != null && !agingBucket.isBlank() && !agingBucket.equalsIgnoreCase(bucket)) {
                continue;
            }

            items.add(new ApAgingItem(
                    inv.getId(),
                    inv.getInvoiceSeries(),
                    inv.getInvoiceNumber(),
                    inv.getSupplierId(),
                    resolveSupplierName(inv, supplierNames),
                    inv.getIssueDate(),
                    inv.getDueDate(),
                    nz(inv.getTotalAmount()),
                    nz(inv.getPaidAmount()),
                    rem,
                    overdueDays,
                    bucket,
                    inv.getPaymentStatus()
            ));
        }

        items.sort(Comparator.comparingLong(ApAgingItem::overdueDays).reversed()
                .thenComparing(ApAgingItem::remainingAmount, Comparator.reverseOrder()));

        BigDecimal totalRem = notDueAmt.add(d1To15Amt).add(d16To30Amt).add(over30Amt).add(noDueAmt);
        ApAgingBucketSummary summary = new ApAgingBucketSummary(
                notDueAmt, notDueCnt, d1To15Amt, d1To15Cnt, d16To30Amt, d16To30Cnt,
                over30Amt, over30Cnt, noDueAmt, noDueCnt, totalRem
        );
        return new ApAgingReportResponse(refDate, summary, items);
    }

    // ==================== 2. EXPENSE REPORT ====================

    @Transactional(readOnly = true)
    public ExpenseReportResponse getExpenseReport(
            LocalDate fromDate,
            LocalDate toDate,
            UUID supplierId,
            UUID expenseCategoryId,
            ApprovalStatus approvalStatus
    ) {
        List<Invoice> filtered = invoiceRepository.findAll().stream()
                .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                .filter(i -> matchesDateRange(effectiveDate(i), fromDate, toDate))
                .filter(i -> supplierId == null || supplierId.equals(i.getSupplierId()))
                .filter(i -> expenseCategoryId == null || expenseCategoryId.equals(i.getExpenseCategoryId()))
                .filter(i -> approvalStatus == null || approvalStatus == i.getApprovalStatus())
                .sorted(Comparator.comparing(this::effectiveDate).reversed())
                .toList();

        Map<UUID, String> supplierNames = loadSupplierNames(filtered);
        Map<UUID, String> categoryNames = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(ExpenseCategory::getId, ExpenseCategory::getName));

        BigDecimal sumSub = BigDecimal.ZERO, sumVat = BigDecimal.ZERO, sumTot = BigDecimal.ZERO, sumPaid = BigDecimal.ZERO, sumRem = BigDecimal.ZERO;
        Map<String, BigDecimal[]> catSums = new LinkedHashMap<>();
        Map<String, Long> catCounts = new LinkedHashMap<>();
        Map<String, UUID> catIds = new LinkedHashMap<>();
        List<ExpenseReportItem> items = new ArrayList<>();

        for (Invoice inv : filtered) {
            BigDecimal sub = nz(inv.getSubtotal());
            BigDecimal vat = nz(inv.getVatAmount());
            BigDecimal tot = nz(inv.getTotalAmount());
            BigDecimal paid = nz(inv.getPaidAmount());
            BigDecimal rem = nz(inv.getRemainingAmount());

            sumSub = sumSub.add(sub);
            sumVat = sumVat.add(vat);
            sumTot = sumTot.add(tot);
            sumPaid = sumPaid.add(paid);
            sumRem = sumRem.add(rem);

            String catName = inv.getExpenseCategoryId() != null
                    ? categoryNames.getOrDefault(inv.getExpenseCategoryId(), "Chưa phân loại")
                    : "Chưa phân loại";
            catIds.putIfAbsent(catName, inv.getExpenseCategoryId());
            catCounts.merge(catName, 1L, Long::sum);
            catSums.compute(catName, (k, v) -> v == null
                    ? new BigDecimal[]{sub, vat, tot, paid, rem}
                    : new BigDecimal[]{v[0].add(sub), v[1].add(vat), v[2].add(tot), v[3].add(paid), v[4].add(rem)});

            items.add(new ExpenseReportItem(
                    inv.getId(),
                    inv.getInvoiceSeries(),
                    inv.getInvoiceNumber(),
                    inv.getIssueDate(),
                    resolveSupplierName(inv, supplierNames),
                    catName,
                    inv.getApprovalStatus(),
                    inv.getPaymentStatus(),
                    sub, vat, tot, paid, rem
            ));
        }

        List<ExpenseCategorySummary> byCategory = catSums.entrySet().stream()
                .sorted((a, b) -> b.getValue()[2].compareTo(a.getValue()[2]))
                .map(e -> new ExpenseCategorySummary(
                        catIds.get(e.getKey()),
                        e.getKey(),
                        catCounts.getOrDefault(e.getKey(), 0L),
                        e.getValue()[0], e.getValue()[1], e.getValue()[2], e.getValue()[3], e.getValue()[4]
                ))
                .toList();

        return new ExpenseReportResponse(fromDate, toDate, sumSub, sumVat, sumTot, sumPaid, sumRem, byCategory, items);
    }

    // ==================== 3. INPUT VAT REPORT ====================

    @Transactional(readOnly = true)
    public InputVatReportResponse getInputVatReport(
            LocalDate fromDate,
            LocalDate toDate,
            UUID supplierId,
            String taxRateCode
    ) {
        // Strictly per SRS [753]: ONLY APPROVED & non-VOIDED invoices by issueDate
        List<Invoice> approvedInvoices = invoiceRepository.findAll().stream()
                .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                .filter(i -> i.getApprovalStatus() == ApprovalStatus.APPROVED)
                .filter(i -> matchesDateRange(i.getIssueDate() != null ? i.getIssueDate() : effectiveDate(i), fromDate, toDate))
                .filter(i -> supplierId == null || supplierId.equals(i.getSupplierId()))
                .sorted(Comparator.comparing(this::effectiveDate).reversed())
                .toList();

        Map<UUID, String> supplierNames = loadSupplierNames(approvedInvoices);
        Map<String, String> rateLabels = taxRateRepository.findAll().stream()
                .collect(Collectors.toMap(TaxRate::getCode, TaxRate::getLabel));

        BigDecimal totalTaxable = BigDecimal.ZERO, totalVat = BigDecimal.ZERO, totalWithVat = BigDecimal.ZERO;
        Map<String, BigDecimal[]> rateSums = new LinkedHashMap<>();
        Map<String, Long> rateCounts = new LinkedHashMap<>();
        List<InputVatReportItem> items = new ArrayList<>();

        for (Invoice inv : approvedInvoices) {
            List<InvoiceTaxSummary> summaries = taxSummaryRepository.findByInvoiceIdOrderByTaxRateCodeAsc(inv.getId());
            for (InvoiceTaxSummary s : summaries) {
                if (taxRateCode != null && !taxRateCode.isBlank() && !taxRateCode.equalsIgnoreCase(s.getTaxRateCode())) {
                    continue;
                }
                BigDecimal taxable = nz(s.getTaxableAmount());
                BigDecimal vat = nz(s.getVatAmount());
                BigDecimal withVat = nz(s.getTotalWithVat());

                totalTaxable = totalTaxable.add(taxable);
                totalVat = totalVat.add(vat);
                totalWithVat = totalWithVat.add(withVat);

                rateCounts.merge(s.getTaxRateCode(), 1L, Long::sum);
                rateSums.compute(s.getTaxRateCode(), (k, v) -> v == null
                        ? new BigDecimal[]{taxable, vat, withVat}
                        : new BigDecimal[]{v[0].add(taxable), v[1].add(vat), v[2].add(withVat)});

                items.add(new InputVatReportItem(
                        inv.getId(),
                        inv.getInvoiceSeries(),
                        inv.getInvoiceNumber(),
                        inv.getIssueDate(),
                        resolveSupplierName(inv, supplierNames),
                        inv.getSellerTaxCode(),
                        s.getTaxRateCode(),
                        rateLabels.getOrDefault(s.getTaxRateCode(), s.getTaxRateCode()),
                        taxable, vat, withVat
                ));
            }
        }

        List<VatRateSummary> byTaxRate = rateSums.entrySet().stream()
                .map(e -> new VatRateSummary(
                        e.getKey(),
                        rateLabels.getOrDefault(e.getKey(), e.getKey()),
                        rateCounts.getOrDefault(e.getKey(), 0L),
                        e.getValue()[0], e.getValue()[1], e.getValue()[2]
                ))
                .toList();

        return new InputVatReportResponse(fromDate, toDate, totalTaxable, totalVat, totalWithVat, byTaxRate, items);
    }

    // ==================== 4. SUPPLIER SUMMARY ====================

    @Transactional(readOnly = true)
    public SupplierSummaryReportResponse getSupplierSummaryReport(
            LocalDate fromDate,
            LocalDate toDate,
            SupplierStatus status,
            String query
    ) {
        List<Supplier> suppliers = supplierRepository.findAll().stream()
                .filter(s -> status == null || s.getStatus() == status)
                .filter(s -> {
                    if (query == null || query.isBlank()) return true;
                    String q = query.trim().toLowerCase(Locale.ROOT);
                    return (s.getName() != null && s.getName().toLowerCase(Locale.ROOT).contains(q))
                            || (s.getTaxCode() != null && s.getTaxCode().toLowerCase(Locale.ROOT).contains(q));
                })
                .toList();

        Map<UUID, List<Invoice>> invoicesBySupplier = invoiceRepository.findAll().stream()
                .filter(i -> i.getProcessingStatus() != ProcessingStatus.VOIDED)
                .filter(i -> i.getSupplierId() != null)
                .filter(i -> matchesDateRange(effectiveDate(i), fromDate, toDate))
                .collect(Collectors.groupingBy(Invoice::getSupplierId));

        long grandInvoices = 0;
        BigDecimal grandInvoiced = BigDecimal.ZERO, grandPaid = BigDecimal.ZERO, grandRem = BigDecimal.ZERO;
        List<SupplierSummaryItem> items = new ArrayList<>();

        for (Supplier s : suppliers) {
            List<Invoice> supInvoices = invoicesBySupplier.getOrDefault(s.getId(), List.of());
            BigDecimal invSum = BigDecimal.ZERO, paidSum = BigDecimal.ZERO, remSum = BigDecimal.ZERO;
            long overdue = 0;
            for (Invoice inv : supInvoices) {
                invSum = invSum.add(nz(inv.getTotalAmount()));
                paidSum = paidSum.add(nz(inv.getPaidAmount()));
                remSum = remSum.add(nz(inv.getRemainingAmount()));
                if (InvoiceDtos.computeIsOverdue(inv)) overdue++;
            }
            grandInvoices += supInvoices.size();
            grandInvoiced = grandInvoiced.add(invSum);
            grandPaid = grandPaid.add(paidSum);
            grandRem = grandRem.add(remSum);

            items.add(new SupplierSummaryItem(
                    s.getId(), s.getName(), s.getTaxCode(), s.getStatus(),
                    supInvoices.size(), invSum, paidSum, remSum, overdue
            ));
        }

        items.sort(Comparator.comparing(SupplierSummaryItem::totalInvoiced).reversed());
        return new SupplierSummaryReportResponse(
                fromDate, toDate, items.size(), grandInvoices, grandInvoiced, grandPaid, grandRem, items
        );
    }

    // ==================== HELPERS ====================

    private Map<UUID, String> loadSupplierNames(List<Invoice> invoices) {
        var ids = invoices.stream().map(Invoice::getSupplierId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        return supplierRepository.findAllById(ids).stream().collect(Collectors.toMap(Supplier::getId, Supplier::getName));
    }

    private String resolveSupplierName(Invoice inv, Map<UUID, String> supplierNames) {
        if (inv.getSupplierId() != null && supplierNames.containsKey(inv.getSupplierId())) {
            return supplierNames.get(inv.getSupplierId());
        }
        return inv.getSellerNameRaw() != null ? inv.getSellerNameRaw() : "Chưa gắn NCC";
    }

    private LocalDate effectiveDate(Invoice inv) {
        if (inv.getIssueDate() != null) return inv.getIssueDate();
        return inv.getCreatedAt() != null ? inv.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate() : LocalDate.now();
    }

    private boolean matchesDateRange(LocalDate date, LocalDate fromDate, LocalDate toDate) {
        if (fromDate != null && date.isBefore(fromDate)) return false;
        if (toDate != null && date.isAfter(toDate)) return false;
        return true;
    }

    private BigDecimal nz(BigDecimal val) {
        return val != null ? val : BigDecimal.ZERO;
    }
}
