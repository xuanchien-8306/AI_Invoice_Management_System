package com.aims.modules.invoice.service;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.file.dto.FileDtos.InvoiceFileResponse;
import com.aims.modules.file.repository.InvoiceFileRepository;
import com.aims.modules.file.service.FileService;
import com.aims.modules.invoice.dto.InvoiceDtos;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceSummaryResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.RevisionResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.TaxSummaryResponse;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.InvoiceItem;
import com.aims.modules.invoice.entity.InvoiceRevision;
import com.aims.modules.invoice.entity.InvoiceTaxSummary;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.event.InvoiceDataChangedEvent;
import com.aims.modules.invoice.repository.InvoiceItemRepository;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.invoice.repository.InvoiceRevisionRepository;
import com.aims.modules.invoice.repository.InvoiceTaxSummaryRepository;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.criteria.Predicate;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class InvoiceService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository itemRepository;
    private final InvoiceTaxSummaryRepository taxSummaryRepository;
    private final InvoiceRevisionRepository revisionRepository;
    private final InvoiceFileRepository fileRepository;
    private final SupplierRepository supplierRepository;
    private final ExpenseCategoryRepository expenseCategoryRepository;
    private final TaxRateRepository taxRateRepository;
    private final CompanyProfileRepository companyProfileRepository;
    private final UserRepository userRepository;
    private final FileService fileService;
    private final AuditService auditService;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;

    public InvoiceService(
            InvoiceRepository invoiceRepository,
            InvoiceItemRepository itemRepository,
            InvoiceTaxSummaryRepository taxSummaryRepository,
            InvoiceRevisionRepository revisionRepository,
            InvoiceFileRepository fileRepository,
            SupplierRepository supplierRepository,
            ExpenseCategoryRepository expenseCategoryRepository,
            TaxRateRepository taxRateRepository,
            CompanyProfileRepository companyProfileRepository,
            UserRepository userRepository,
            FileService fileService,
            AuditService auditService,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper
    ) {
        this.invoiceRepository = invoiceRepository;
        this.itemRepository = itemRepository;
        this.taxSummaryRepository = taxSummaryRepository;
        this.revisionRepository = revisionRepository;
        this.fileRepository = fileRepository;
        this.supplierRepository = supplierRepository;
        this.expenseCategoryRepository = expenseCategoryRepository;
        this.taxRateRepository = taxRateRepository;
        this.companyProfileRepository = companyProfileRepository;
        this.userRepository = userRepository;
        this.fileService = fileService;
        this.auditService = auditService;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public InvoiceDetailResponse uploadInvoice(
            MultipartFile file,
            InvoiceType invoiceType,
            UUID supplierId,
            UUID actorId,
            String actorRole
    ) {
        Invoice invoice = new Invoice();
        invoice.setInvoiceType(invoiceType != null ? invoiceType : InvoiceType.STANDARD);
        invoice.setProcessingStatus(ProcessingStatus.UPLOADED);
        invoice.setApprovalStatus(ApprovalStatus.NOT_SUBMITTED);
        invoice.setPaymentStatus(PaymentStatus.UNPAID);
        invoice.setExtractionSource("MANUAL");
        invoice.setCreatedBy(actorId);

        if (supplierId != null) {
            Supplier sup = validateActiveSupplier(supplierId);
            invoice.setSupplierId(sup.getId());
            invoice.setSellerNameRaw(sup.getName());
            invoice.setSellerTaxCode(sup.getTaxCode());
            invoice.setSellerAddressRaw(sup.getAddress());
        }

        companyProfileRepository.findById((short) 1).ifPresent(cp -> {
            invoice.setBuyerNameRaw(cp.getLegalName());
            invoice.setBuyerTaxCode(cp.getTaxCode());
        });

        Invoice saved = invoiceRepository.save(invoice);
        fileService.uploadForInvoice(saved.getId(), file, actorId, actorRole);

        auditService.record("INVOICE", saved.getId().toString(), "CREATE_INVOICE_UPLOAD", false, actorId, actorRole, null, saved.getId().toString(), null);
        return getInvoiceDetail(saved.getId());
    }

    @Transactional
    public InvoiceFileResponse attachFileToInvoice(UUID invoiceId, MultipartFile file, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        ensureEditable(invoice);
        return fileService.uploadForInvoice(invoiceId, file, actorId, actorRole);
    }

    @Transactional
    public InvoiceDetailResponse createInvoice(SaveInvoiceRequest req, UUID actorId, String actorRole) {
        Invoice invoice = new Invoice();
        invoice.setProcessingStatus(ProcessingStatus.NEEDS_REVIEW);
        invoice.setApprovalStatus(ApprovalStatus.NOT_SUBMITTED);
        invoice.setPaymentStatus(PaymentStatus.UNPAID);
        invoice.setExtractionSource("MANUAL");
        invoice.setCreatedBy(actorId);

        applyHeaderAndValidate(invoice, req, null);
        Invoice saved = invoiceRepository.save(invoice);
        replaceItemsAndRecalculate(saved, req.items());
        saved = invoiceRepository.save(saved);

        InvoiceDetailResponse detail = getInvoiceDetail(saved.getId());
        auditService.record("INVOICE", saved.getId().toString(), "CREATE_INVOICE", false, actorId, actorRole, null, detail, null);
        return detail;
    }

    @Transactional(readOnly = true)
    public PageResponse<InvoiceSummaryResponse> listInvoices(
            String query,
            ProcessingStatus processingStatus,
            ApprovalStatus approvalStatus,
            PaymentStatus paymentStatus,
            UUID supplierId,
            Boolean onlyOverdue,
            LocalDate issueDateFrom,
            LocalDate issueDateTo,
            Pageable pageable
    ) {
        Specification<Invoice> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("invoiceSeries"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("invoiceNumber"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("sellerNameRaw"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("sellerTaxCode"), "")), pattern)
                ));
            }
            if (processingStatus != null) {
                predicates.add(cb.equal(root.get("processingStatus"), processingStatus));
            }
            if (approvalStatus != null) {
                predicates.add(cb.equal(root.get("approvalStatus"), approvalStatus));
            }
            if (paymentStatus != null) {
                predicates.add(cb.equal(root.get("paymentStatus"), paymentStatus));
            }
            if (supplierId != null) {
                predicates.add(cb.equal(root.get("supplierId"), supplierId));
            }
            if (issueDateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("issueDate"), issueDateFrom));
            }
            if (issueDateTo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("issueDate"), issueDateTo));
            }
            if (Boolean.TRUE.equals(onlyOverdue)) {
                predicates.add(root.get("paymentStatus").in(PaymentStatus.UNPAID, PaymentStatus.PARTIALLY_PAID));
                predicates.add(cb.lessThan(root.get("dueDate"), LocalDate.now()));
                predicates.add(cb.notEqual(root.get("processingStatus"), ProcessingStatus.VOIDED));
                predicates.add(cb.notEqual(root.get("approvalStatus"), ApprovalStatus.REJECTED));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Invoice> page = invoiceRepository.findAll(spec, pageable);

        Set<UUID> supplierIds = page.getContent().stream().map(Invoice::getSupplierId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, String> supplierNames = supplierIds.isEmpty() ? Map.of()
                : supplierRepository.findAllById(supplierIds).stream().collect(Collectors.toMap(Supplier::getId, Supplier::getName));

        Set<UUID> categoryIds = page.getContent().stream().map(Invoice::getExpenseCategoryId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, String> categoryNames = categoryIds.isEmpty() ? Map.of()
                : expenseCategoryRepository.findAllById(categoryIds).stream().collect(Collectors.toMap(ExpenseCategory::getId, ExpenseCategory::getName));

        List<InvoiceSummaryResponse> items = page.getContent().stream()
                .map(inv -> InvoiceSummaryResponse.from(
                        inv,
                        inv.getSupplierId() != null ? supplierNames.get(inv.getSupplierId()) : null,
                        inv.getExpenseCategoryId() != null ? categoryNames.get(inv.getExpenseCategoryId()) : null,
                        fileRepository.countByInvoiceId(inv.getId())
                ))
                .toList();

        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public InvoiceDetailResponse getInvoiceDetail(UUID id) {
        Invoice inv = findInvoiceOrThrow(id);
        String supplierName = inv.getSupplierId() != null
                ? supplierRepository.findById(inv.getSupplierId()).map(Supplier::getName).orElse(inv.getSellerNameRaw())
                : inv.getSellerNameRaw();
        String categoryName = inv.getExpenseCategoryId() != null
                ? expenseCategoryRepository.findById(inv.getExpenseCategoryId()).map(ExpenseCategory::getName).orElse(null)
                : null;
        String createdByName = userRepository.findById(inv.getCreatedBy()).map(User::getFullName).orElse("Hệ thống");

        List<InvoiceItemResponse> items = itemRepository.findByInvoiceIdOrderByLineNoAsc(id).stream()
                .map(InvoiceItemResponse::from)
                .toList();
        List<TaxSummaryResponse> summaries = taxSummaryRepository.findByInvoiceIdOrderByTaxRateCodeAsc(id).stream()
                .map(TaxSummaryResponse::from)
                .toList();
        List<InvoiceFileResponse> files = fileService.listByInvoice(id);
        int revisionCount = revisionRepository.countByInvoiceId(id);

        boolean isOverdue = InvoiceDtos.computeIsOverdue(inv);
        long overdueDays = isOverdue ? ChronoUnit.DAYS.between(inv.getDueDate(), LocalDate.now()) : 0;

        return new InvoiceDetailResponse(
                inv.getId(),
                inv.getSupplierId(),
                supplierName,
                inv.getExpenseCategoryId(),
                categoryName,
                inv.getInvoiceType(),
                inv.getReferenceInvoiceId(),
                inv.getInvoiceSeries(),
                inv.getInvoiceNumber(),
                inv.getTaxAuthorityCode(),
                inv.getLookupCode(),
                inv.getIssueDate(),
                inv.getDueDate(),
                inv.getSellerNameRaw(),
                inv.getSellerTaxCode(),
                inv.getSellerAddressRaw(),
                inv.getSellerBankAccountRaw(),
                inv.getBuyerNameRaw(),
                inv.getBuyerTaxCode(),
                inv.getCurrencyCode(),
                inv.getSubtotal(),
                inv.getInvoiceDiscountAmount(),
                inv.getVatAmount(),
                inv.getOtherFeesAmount(),
                inv.getTotalAmount(),
                inv.getAmountInWords(),
                inv.getPaidAmount(),
                inv.getRemainingAmount(),
                inv.getProcessingStatus(),
                inv.getApprovalStatus(),
                inv.getPaymentStatus(),
                isOverdue,
                overdueDays,
                inv.getNotes(),
                inv.getVoidReason(),
                inv.getCreatedBy(),
                createdByName,
                inv.getVersion(),
                items,
                summaries,
                files,
                revisionCount,
                inv.getCreatedAt(),
                inv.getUpdatedAt()
        );
    }

    @Transactional
    public InvoiceDetailResponse updateInvoice(UUID id, SaveInvoiceRequest req, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(id);
        ensureEditable(invoice);

        if (req.version() != null && !req.version().equals(invoice.getVersion())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "CONCURRENT_MODIFICATION",
                    "Dữ liệu vừa được cập nhật bởi phiên khác, vui lòng tải lại"
            );
        }

        InvoiceDetailResponse before = getInvoiceDetail(id);
        applyHeaderAndValidate(invoice, req, id);
        if (invoice.getProcessingStatus() == ProcessingStatus.UPLOADED) {
            invoice.setProcessingStatus(ProcessingStatus.NEEDS_REVIEW);
        }
        replaceItemsAndRecalculate(invoice, req.items());
        invoiceRepository.saveAndFlush(invoice);

        InvoiceDetailResponse after = getInvoiceDetail(id);
        auditService.record("INVOICE", id.toString(), "UPDATE_INVOICE", false, actorId, actorRole, before, after, null);
        eventPublisher.publishEvent(new InvoiceDataChangedEvent(id, actorId, actorRole));
        return after;
    }

    @Transactional
    public InvoiceDetailResponse verifyInvoice(UUID id, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(id);
        ensureEditable(invoice);

        List<InvoiceItem> items = itemRepository.findByInvoiceIdOrderByLineNoAsc(id);
        if (items.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "ITEMS_REQUIRED",
                    "Hóa đơn xác nhận (VERIFIED) phải có ít nhất 1 dòng hàng hóa/dịch vụ"
            );
        }
        if (isBlank(invoice.getInvoiceSeries()) || isBlank(invoice.getInvoiceNumber())) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "INVOICE_IDENTITY_REQUIRED",
                    "Vui lòng nhập đầy đủ Ký hiệu hóa đơn và Số hóa đơn trước khi xác nhận"
            );
        }
        if (invoice.getIssueDate() == null || invoice.getDueDate() == null) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "DATES_REQUIRED",
                    "Vui lòng nhập đầy đủ Ngày lập và Ngày đến hạn trước khi xác nhận"
            );
        }
        if (invoice.getExpenseCategoryId() == null) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "CATEGORY_REQUIRED",
                    "Vui lòng chọn Loại chi phí trước khi xác nhận hóa đơn"
            );
        }

        CompanyProfile company = companyProfileRepository.findById((short) 1).orElse(null);
        if (company != null && !"0000000000".equals(company.getTaxCode())) {
            if (isBlank(invoice.getBuyerTaxCode()) || !company.getTaxCode().equals(invoice.getBuyerTaxCode().trim())) {
                throw new BusinessException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "BUYER_TAX_CODE_MISMATCH",
                        "Mã số thuế người mua trên hóa đơn không khớp MST doanh nghiệp đã cấu hình (" + company.getTaxCode() + ")"
                );
            }
        }

        // Verify sets ONLY processingStatus = VERIFIED (NEVER auto-approves!)
        invoice.setProcessingStatus(ProcessingStatus.VERIFIED);
        invoiceRepository.saveAndFlush(invoice);

        InvoiceDetailResponse snapshot = getInvoiceDetail(id);
        saveRevision(id, "VERIFIED", snapshot, "Kế toán xác nhận dữ liệu hóa đơn hợp lệ", actorId);
        InvoiceDetailResponse detail = getInvoiceDetail(id);
        auditService.record("INVOICE", id.toString(), "VERIFY_INVOICE", true, actorId, actorRole, null, detail, null);
        return detail;
    }

    @Transactional
    public InvoiceDetailResponse voidInvoice(UUID id, String reason, UUID actorId, UserRole actorRole) {
        Invoice invoice = findInvoiceOrThrow(id);
        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "ALREADY_VOIDED", "Hóa đơn đã được hủy trước đó");
        }
        if (invoice.getPaymentStatus() != PaymentStatus.UNPAID) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVOICE_HAS_PAYMENTS",
                    "Không thể hủy hóa đơn đã phát sinh thanh toán. Vui lòng hủy bút toán thanh toán trước."
            );
        }
        if (actorRole == UserRole.ACCOUNTANT
                && invoice.getApprovalStatus() != ApprovalStatus.NOT_SUBMITTED
                && invoice.getApprovalStatus() != ApprovalStatus.REVISION_REQUESTED) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "MANAGER_REQUIRED_FOR_VOID",
                    "Chỉ Quản lý (MANAGER) mới được hủy hóa đơn đang chờ duyệt hoặc đã phê duyệt"
            );
        }

        ProcessingStatus prev = invoice.getProcessingStatus();
        invoice.setProcessingStatus(ProcessingStatus.VOIDED);
        invoice.setVoidReason(reason.trim());
        invoiceRepository.saveAndFlush(invoice);

        InvoiceDetailResponse snapshot = getInvoiceDetail(id);
        saveRevision(id, "VOIDED", snapshot, reason.trim(), actorId);
        InvoiceDetailResponse detail = getInvoiceDetail(id);
        auditService.record("INVOICE", id.toString(), "VOID_INVOICE", true, actorId, actorRole.name(), prev.name(), "VOIDED", reason.trim());
        return detail;
    }

    @Transactional(readOnly = true)
    public List<RevisionResponse> listRevisions(UUID invoiceId) {
        findInvoiceOrThrow(invoiceId);
        List<InvoiceRevision> revisions = revisionRepository.findByInvoiceIdOrderByRevisionNoDesc(invoiceId);
        Set<UUID> actorIds = revisions.stream().map(InvoiceRevision::getCreatedBy).collect(Collectors.toSet());
        Map<UUID, String> names = actorIds.isEmpty() ? Map.of()
                : userRepository.findAllById(actorIds).stream().collect(Collectors.toMap(User::getId, User::getFullName));

        return revisions.stream()
                .map(r -> RevisionResponse.from(r, names.getOrDefault(r.getCreatedBy(), "Hệ thống")))
                .toList();
    }

    private void applyHeaderAndValidate(Invoice invoice, SaveInvoiceRequest req, UUID existingId) {
        String series = normalizeSeries(req.invoiceSeries());
        String number = trimOrNull(req.invoiceNumber());
        String sellerTax = trimOrNull(req.sellerTaxCode());

        if (req.supplierId() != null) {
            Supplier sup = validateActiveSupplier(req.supplierId());
            invoice.setSupplierId(sup.getId());
            if (sellerTax == null) sellerTax = sup.getTaxCode();
            if (isBlank(req.sellerNameRaw())) invoice.setSellerNameRaw(sup.getName());
            else invoice.setSellerNameRaw(req.sellerNameRaw().trim());
        } else {
            invoice.setSupplierId(null);
            invoice.setSellerNameRaw(trimOrNull(req.sellerNameRaw()));
        }

        if (req.expenseCategoryId() != null) {
            ExpenseCategory cat = expenseCategoryRepository.findById(req.expenseCategoryId())
                    .orElseThrow(() -> new BusinessException(HttpStatus.BAD_REQUEST, "CATEGORY_NOT_FOUND", "Loại chi phí không tồn tại"));
            if (!cat.isActive()) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "CATEGORY_INACTIVE", "Loại chi phí đã tạm ẩn, không thể chọn");
            }
            invoice.setExpenseCategoryId(cat.getId());
        } else {
            invoice.setExpenseCategoryId(null);
        }

        if (req.issueDate() != null && req.issueDate().isAfter(LocalDate.now())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_ISSUE_DATE", "Ngày lập hóa đơn không được lớn hơn ngày hiện tại");
        }
        if (req.issueDate() != null && req.dueDate() != null && req.dueDate().isBefore(req.issueDate())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_DUE_DATE", "Ngày đến hạn không được nhỏ hơn ngày lập hóa đơn");
        }

        // Duplicate active invoice business key check (sellerTaxCode + series + number)
        if (sellerTax != null && series != null && number != null) {
            boolean duplicate = existingId == null
                    ? invoiceRepository.existsBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNot(
                            sellerTax, series, number, ProcessingStatus.VOIDED)
                    : invoiceRepository.existsBySellerTaxCodeAndInvoiceSeriesAndInvoiceNumberAndProcessingStatusNotAndIdNot(
                            sellerTax, series, number, ProcessingStatus.VOIDED, existingId);
            if (duplicate) {
                throw new BusinessException(
                        HttpStatus.CONFLICT,
                        "DUPLICATE_INVOICE",
                        "Số hóa đơn " + series + " / " + number + " của MST " + sellerTax + " đã tồn tại trong hệ thống"
                );
            }
        }

        invoice.setInvoiceType(req.invoiceType() != null ? req.invoiceType() : InvoiceType.STANDARD);
        invoice.setReferenceInvoiceId(req.referenceInvoiceId());
        invoice.setInvoiceSeries(series);
        invoice.setInvoiceNumber(number);
        invoice.setTaxAuthorityCode(trimOrNull(req.taxAuthorityCode()));
        invoice.setLookupCode(trimOrNull(req.lookupCode()));
        invoice.setIssueDate(req.issueDate());
        invoice.setDueDate(req.dueDate());
        invoice.setSellerTaxCode(sellerTax);
        invoice.setSellerAddressRaw(trimOrNull(req.sellerAddressRaw()));
        invoice.setSellerBankAccountRaw(trimOrNull(req.sellerBankAccountRaw()));
        invoice.setBuyerNameRaw(trimOrNull(req.buyerNameRaw()));
        invoice.setBuyerTaxCode(trimOrNull(req.buyerTaxCode()));
        invoice.setInvoiceDiscountAmount(req.invoiceDiscountAmount() != null ? req.invoiceDiscountAmount() : BigDecimal.ZERO);
        invoice.setOtherFeesAmount(req.otherFeesAmount() != null ? req.otherFeesAmount() : BigDecimal.ZERO);
        invoice.setAmountInWords(trimOrNull(req.amountInWords()));
        invoice.setNotes(trimOrNull(req.notes()));
    }

    private void replaceItemsAndRecalculate(Invoice invoice, List<InvoiceItemRequest> itemRequests) {
        itemRepository.deleteByInvoiceId(invoice.getId());
        taxSummaryRepository.deleteByInvoiceId(invoice.getId());
        itemRepository.flush();
        taxSummaryRepository.flush();

        if (itemRequests == null || itemRequests.isEmpty()) {
            invoice.setSubtotal(BigDecimal.ZERO);
            invoice.setVatAmount(BigDecimal.ZERO);
            invoice.setTotalAmount(invoice.getOtherFeesAmount().max(BigDecimal.ZERO));
            invoice.setRemainingAmount(invoice.getTotalAmount().subtract(invoice.getPaidAmount()).max(BigDecimal.ZERO));
            return;
        }

        Map<String, TaxRate> taxRateMap = taxRateRepository.findAll().stream()
                .collect(Collectors.toMap(TaxRate::getCode, Function.identity()));

        BigDecimal sumLineSubtotals = BigDecimal.ZERO;
        BigDecimal sumLineVats = BigDecimal.ZERO;
        Map<String, BigDecimal[]> taxGroups = new LinkedHashMap<>();

        int lineNo = 1;
        for (InvoiceItemRequest req : itemRequests) {
            TaxRate rate = taxRateMap.get(req.taxRateCode());
            if (rate == null || !rate.isActive()) {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "INVALID_TAX_RATE",
                        "Thuế suất không tồn tại hoặc đã ngừng áp dụng: " + req.taxRateCode()
                );
            }

            BigDecimal discount = req.discountAmount() != null ? req.discountAmount() : BigDecimal.ZERO;
            BigDecimal lineSubtotal;
            if (req.quantity() != null && req.unitPrice() != null) {
                BigDecimal gross = req.quantity().multiply(req.unitPrice()).setScale(2, RoundingMode.HALF_UP);
                lineSubtotal = gross.subtract(discount).setScale(2, RoundingMode.HALF_UP);
            } else if (req.lineSubtotal() != null) {
                lineSubtotal = req.lineSubtotal().setScale(2, RoundingMode.HALF_UP);
            } else {
                throw new BusinessException(
                        HttpStatus.BAD_REQUEST,
                        "LINE_SUBTOTAL_REQUIRED",
                        "Dòng hàng #" + lineNo + " cần nhập Số lượng & Đơn giá hoặc Thành tiền trước thuế"
                );
            }

            BigDecimal lineVat = rate.isTaxable()
                    ? lineSubtotal.multiply(rate.getRatePercent()).divide(HUNDRED, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = lineSubtotal.add(lineVat).setScale(2, RoundingMode.HALF_UP);

            InvoiceItem item = new InvoiceItem();
            item.setInvoice(invoice);
            item.setLineNo(lineNo++);
            item.setItemName(req.itemName().trim());
            item.setUnit(trimOrNull(req.unit()));
            item.setQuantity(req.quantity());
            item.setUnitPrice(req.unitPrice());
            item.setDiscountAmount(discount);
            item.setLineSubtotal(lineSubtotal);
            item.setTaxRateCode(rate.getCode());
            item.setVatAmount(lineVat);
            item.setLineTotal(lineTotal);
            itemRepository.save(item);

            sumLineSubtotals = sumLineSubtotals.add(lineSubtotal);
            sumLineVats = sumLineVats.add(lineVat);

            taxGroups.compute(rate.getCode(), (k, acc) -> {
                if (acc == null) return new BigDecimal[]{lineSubtotal, lineVat, lineTotal};
                acc[0] = acc[0].add(lineSubtotal);
                acc[1] = acc[1].add(lineVat);
                acc[2] = acc[2].add(lineTotal);
                return acc;
            });
        }

        for (Map.Entry<String, BigDecimal[]> entry : taxGroups.entrySet()) {
            InvoiceTaxSummary summary = new InvoiceTaxSummary();
            summary.setInvoice(invoice);
            summary.setTaxRateCode(entry.getKey());
            summary.setTaxableAmount(entry.getValue()[0]);
            summary.setVatAmount(entry.getValue()[1]);
            summary.setTotalWithVat(entry.getValue()[2]);
            taxSummaryRepository.save(summary);
        }

        BigDecimal calcSubtotal = sumLineSubtotals.subtract(invoice.getInvoiceDiscountAmount()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal calcVat = sumLineVats.setScale(2, RoundingMode.HALF_UP);
        BigDecimal calcTotal = calcSubtotal.add(calcVat).add(invoice.getOtherFeesAmount()).setScale(2, RoundingMode.HALF_UP);
        if (invoice.getInvoiceType() == InvoiceType.STANDARD && calcTotal.compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "NEGATIVE_TOTAL", "Tổng tiền hóa đơn thông thường không được âm");
        }

        invoice.setSubtotal(calcSubtotal);
        invoice.setVatAmount(calcVat);
        invoice.setTotalAmount(calcTotal);
        invoice.setRemainingAmount(calcTotal.subtract(invoice.getPaidAmount()).max(BigDecimal.ZERO));
    }

    private void ensureEditable(Invoice invoice) {
        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_VOIDED", "Hóa đơn đã bị hủy, không thể chỉnh sửa");
        }
        if (invoice.getApprovalStatus() == ApprovalStatus.APPROVED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_APPROVED_LOCKED", "Hóa đơn đã phê duyệt, dữ liệu tài chính đã bị khóa");
        }
        if (invoice.getApprovalStatus() == ApprovalStatus.PENDING_APPROVAL) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_PENDING_LOCKED", "Hóa đơn đang chờ phê duyệt, không thể chỉnh sửa trực tiếp");
        }
    }

    private Supplier validateActiveSupplier(UUID supplierId) {
        Supplier sup = supplierRepository.findById(supplierId)
                .orElseThrow(() -> new BusinessException(HttpStatus.BAD_REQUEST, "SUPPLIER_NOT_FOUND", "Nhà cung cấp không tồn tại"));
        if (sup.getStatus() == SupplierStatus.INACTIVE) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "SUPPLIER_INACTIVE",
                    "Nhà cung cấp đã ngừng giao dịch (INACTIVE), không thể gán cho hóa đơn mới"
            );
        }
        return sup;
    }

    private void saveRevision(UUID invoiceId, String triggerEvent, Object snapshot, String reason, UUID actorId) {
        int nextRev = revisionRepository.countByInvoiceId(invoiceId) + 1;
        InvoiceRevision rev = new InvoiceRevision();
        rev.setInvoiceId(invoiceId);
        rev.setRevisionNo(nextRev);
        rev.setTriggerEvent(triggerEvent);
        rev.setSnapshotJson(toJson(snapshot));
        rev.setReason(reason);
        rev.setCreatedBy(actorId);
        revisionRepository.save(rev);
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

    private String normalizeSeries(String series) {
        if (series == null || series.isBlank()) return null;
        return series.trim().replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    }

    private String trimOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        return val.trim();
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
