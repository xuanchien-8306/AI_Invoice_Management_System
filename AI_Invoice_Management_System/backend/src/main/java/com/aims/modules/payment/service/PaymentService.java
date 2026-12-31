package com.aims.modules.payment.service;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.repository.SystemConfigurationRepository;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.notification.service.NotificationService;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.invoice.dto.InvoiceDtos;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.payment.dto.PaymentDtos.CreatePaymentRequest;
import com.aims.modules.payment.dto.PaymentDtos.InvoicePaymentSummary;
import com.aims.modules.payment.dto.PaymentDtos.PaymentResponse;
import com.aims.modules.payment.dto.PaymentDtos.VoidPaymentRequest;
import com.aims.modules.payment.entity.Payment;
import com.aims.modules.payment.entity.PaymentMethod;
import com.aims.modules.payment.entity.PaymentRecordStatus;
import com.aims.modules.payment.repository.PaymentRepository;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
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
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class PaymentService {

    private static final BigDecimal DEFAULT_NON_CASH_THRESHOLD = new BigDecimal("20000000");

    private final PaymentRepository paymentRepository;
    private final InvoiceRepository invoiceRepository;
    private final SupplierBankAccountRepository bankAccountRepository;
    private final SystemConfigurationRepository configRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final NotificationService notificationService;

    public PaymentService(
            PaymentRepository paymentRepository,
            InvoiceRepository invoiceRepository,
            SupplierBankAccountRepository bankAccountRepository,
            SystemConfigurationRepository configRepository,
            UserRepository userRepository,
            AuditService auditService,
            NotificationService notificationService
    ) {
        this.paymentRepository = paymentRepository;
        this.invoiceRepository = invoiceRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.configRepository = configRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    @Transactional
    public PaymentResponse createPayment(
            UUID invoiceId,
            String rawIdempotencyKey,
            CreatePaymentRequest req,
            UUID actorId,
            String actorRole
    ) {
        String idempotencyKey = validateIdempotencyKey(rawIdempotencyKey);

        // Acquire PESSIMISTIC_WRITE lock on invoice row FIRST to serialize concurrent payment requests
        Invoice invoice = invoiceRepository.findByIdForUpdate(invoiceId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Không tìm thấy hóa đơn"));

        // Idempotency check (after acquiring row lock to avoid same-invoice race conditions)
        Payment existing = paymentRepository.findByIdempotencyKey(idempotencyKey).orElse(null);
        if (existing != null) {
            if (isSamePayload(existing, invoiceId, req)) {
                return toResponse(existing, invoice, true);
            }
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "IDEMPOTENCY_KEY_CONFLICT",
                    "Khóa lũy đẳng (Idempotency-Key) đã được sử dụng cho một giao dịch thanh toán khác với dữ liệu khác"
            );
        }

        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_VOIDED", "Không thể thanh toán hóa đơn đã hủy");
        }
        if (invoice.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVOICE_NOT_APPROVED",
                    "Chỉ được ghi nhận thanh toán cho hóa đơn đã phê duyệt (APPROVED)"
            );
        }
        if (req.paymentDate().isAfter(LocalDate.now())) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT_DATE", "Ngày thanh toán không được lớn hơn ngày hiện tại");
        }

        BigDecimal totalAmount = invoice.getTotalAmount() != null ? invoice.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal currentPaid = paymentRepository.sumAmountByInvoiceIdAndStatus(invoiceId, PaymentRecordStatus.CONFIRMED)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalAmount.subtract(currentPaid).setScale(2, RoundingMode.HALF_UP);
        BigDecimal payAmount = req.amount().setScale(2, RoundingMode.HALF_UP);

        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_ALREADY_PAID", "Hóa đơn đã được thanh toán đủ");
        }
        if (payAmount.compareTo(remaining) > 0) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "PAYMENT_EXCEEDS_REMAINING",
                    "Số tiền thanh toán (" + payAmount.toPlainString() + " VND) vượt quá số tiền còn phải trả ("
                            + remaining.toPlainString() + " VND)"
            );
        }

        boolean warningTriggered = false;
        List<String> warningReasons = new ArrayList<>();

        // Check non-cash payment threshold warning from system_configurations (never hardcoded)
        BigDecimal nonCashThreshold = resolveNonCashThreshold();
        if (req.paymentMethod() == PaymentMethod.CASH && totalAmount.compareTo(nonCashThreshold) >= 0) {
            warningTriggered = true;
            warningReasons.add("Thanh toán TIỀN MẶT cho hóa đơn từ " + nonCashThreshold.toPlainString()
                    + " VND trở lên có thể không đủ điều kiện khấu trừ thuế GTGT.");
        }

        // Validate supplier bank account if provided
        if (req.supplierBankAccountId() != null) {
            SupplierBankAccount bank = bankAccountRepository.findById(req.supplierBankAccountId())
                    .orElseThrow(() -> new BusinessException(HttpStatus.BAD_REQUEST, "BANK_ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản ngân hàng NCC"));
            if (invoice.getSupplierId() != null && !bank.getSupplier().getId().equals(invoice.getSupplierId())) {
                throw new BusinessException(HttpStatus.BAD_REQUEST, "BANK_ACCOUNT_SUPPLIER_MISMATCH", "Tài khoản ngân hàng không thuộc nhà cung cấp của hóa đơn này");
            }
            if (bank.getVerificationStatus() != BankVerificationStatus.VERIFIED) {
                warningTriggered = true;
                warningReasons.add("Tài khoản ngân hàng " + bank.getAccountNumber() + " chưa được xác minh (VERIFIED).");
            }
        }

        if (warningTriggered && !req.confirmWarning()) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PAYMENT_WARNING_CONFIRMATION_REQUIRED",
                    String.join(" ", warningReasons) + " Vui lòng xác nhận cảnh báo (confirmWarning = true) để tiếp tục."
            );
        }

        Payment payment = new Payment();
        payment.setInvoiceId(invoiceId);
        payment.setPaymentDate(req.paymentDate());
        payment.setAmount(payAmount);
        payment.setPaymentMethod(req.paymentMethod());
        payment.setSupplierBankAccountId(req.supplierBankAccountId());
        payment.setReferenceNo(req.referenceNo() != null && !req.referenceNo().isBlank() ? req.referenceNo().trim() : null);
        payment.setStatus(PaymentRecordStatus.CONFIRMED);
        payment.setWarningAcknowledged(warningTriggered && req.confirmWarning());
        payment.setIdempotencyKey(idempotencyKey);
        payment.setCreatedBy(actorId);
        payment = paymentRepository.saveAndFlush(payment);

        recalculateInvoicePaymentState(invoice);
        invoiceRepository.saveAndFlush(invoice);

        auditService.record(
                "PAYMENT",
                payment.getId().toString(),
                "CREATE_PAYMENT",
                true,
                actorId,
                actorRole,
                null,
                Map.of(
                        "paymentId", payment.getId(),
                        "invoiceId", invoiceId,
                        "amount", payAmount,
                        "paymentMethod", req.paymentMethod().name(),
                        "newPaidAmount", invoice.getPaidAmount(),
                        "newRemainingAmount", invoice.getRemainingAmount(),
                        "newPaymentStatus", invoice.getPaymentStatus().name()
                ),
                payment.getReferenceNo()
        );

        notificationService.notifyRole(
                UserRole.MANAGER,
                actorId,
                "PAYMENT_RECORDED",
                "Đã ghi nhận thanh toán hóa đơn",
                "Kế toán vừa ghi nhận đợt thanh toán " + payAmount.toPlainString() + " VND (" + invoice.getPaymentStatus() + ").",
                "INVOICE",
                invoiceId
        );

        return toResponse(payment, invoice, false);
    }

    @Transactional
    public PaymentResponse voidPayment(UUID paymentId, VoidPaymentRequest req, UUID actorId, String actorRole) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "PAYMENT_NOT_FOUND", "Không tìm thấy bút toán thanh toán"));

        // Lock parent invoice to keep paid_amount & payment_status strictly consistent
        Invoice invoice = invoiceRepository.findByIdForUpdate(payment.getInvoiceId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Không tìm thấy hóa đơn"));

        if (payment.getStatus() == PaymentRecordStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "PAYMENT_ALREADY_VOIDED", "Bút toán thanh toán đã được hủy trước đó");
        }

        payment.setStatus(PaymentRecordStatus.VOIDED);
        payment.setVoidReason(req.reason().trim());
        payment.setVoidedBy(actorId);
        payment.setVoidedAt(Instant.now());
        payment = paymentRepository.saveAndFlush(payment);

        recalculateInvoicePaymentState(invoice);
        invoiceRepository.saveAndFlush(invoice);

        auditService.record(
                "PAYMENT",
                payment.getId().toString(),
                "VOID_PAYMENT",
                true,
                actorId,
                actorRole,
                PaymentRecordStatus.CONFIRMED.name(),
                PaymentRecordStatus.VOIDED.name(),
                payment.getVoidReason()
        );

        notificationService.notifyRole(
                UserRole.MANAGER,
                actorId,
                "PAYMENT_VOIDED",
                "Bút toán thanh toán đã bị hủy (VOID)",
                "Kế toán đã hủy bút toán thanh toán " + payment.getAmount().toPlainString() + " VND. Lý do: " + payment.getVoidReason(),
                "INVOICE",
                payment.getInvoiceId()
        );

        return toResponse(payment, invoice, false);
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> listPaymentsByInvoice(UUID invoiceId) {
        Invoice invoice = invoiceRepository.findById(invoiceId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Không tìm thấy hóa đơn"));
        List<Payment> payments = paymentRepository.findByInvoiceIdOrderByPaymentDateDescCreatedAtDesc(invoiceId);
        return mapList(payments, Map.of(invoiceId, invoice));
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> listAllPayments(
            UUID invoiceId,
            PaymentRecordStatus status,
            PaymentMethod paymentMethod,
            String query,
            Pageable pageable
    ) {
        Specification<Payment> spec = (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (invoiceId != null) predicates.add(cb.equal(root.get("invoiceId"), invoiceId));
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (paymentMethod != null) predicates.add(cb.equal(root.get("paymentMethod"), paymentMethod));
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("referenceNo"), "")), pattern),
                        cb.like(cb.lower(root.get("idempotencyKey")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Payment> page = paymentRepository.findAll(spec, pageable);
        Set<UUID> invoiceIds = page.getContent().stream().map(Payment::getInvoiceId).collect(Collectors.toSet());
        Map<UUID, Invoice> invoiceMap = invoiceIds.isEmpty() ? Map.of()
                : invoiceRepository.findAllById(invoiceIds).stream().collect(Collectors.toMap(Invoice::getId, Function.identity()));

        List<PaymentResponse> items = mapList(page.getContent(), invoiceMap);
        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    private void recalculateInvoicePaymentState(Invoice invoice) {
        BigDecimal totalAmount = invoice.getTotalAmount() != null ? invoice.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal paid = paymentRepository.sumAmountByInvoiceIdAndStatus(invoice.getId(), PaymentRecordStatus.CONFIRMED)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = totalAmount.subtract(paid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        invoice.setPaidAmount(paid);
        invoice.setRemainingAmount(remaining);
        if (paid.compareTo(BigDecimal.ZERO) <= 0) {
            invoice.setPaymentStatus(PaymentStatus.UNPAID);
        } else if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            invoice.setPaymentStatus(PaymentStatus.PAID);
        } else {
            invoice.setPaymentStatus(PaymentStatus.PARTIALLY_PAID);
        }
    }

    private boolean isSamePayload(Payment existing, UUID invoiceId, CreatePaymentRequest req) {
        String reqRef = req.referenceNo() != null && !req.referenceNo().isBlank() ? req.referenceNo().trim() : null;
        return Objects.equals(existing.getInvoiceId(), invoiceId)
                && Objects.equals(existing.getPaymentDate(), req.paymentDate())
                && existing.getAmount().compareTo(req.amount().setScale(2, RoundingMode.HALF_UP)) == 0
                && existing.getPaymentMethod() == req.paymentMethod()
                && Objects.equals(existing.getSupplierBankAccountId(), req.supplierBankAccountId())
                && Objects.equals(existing.getReferenceNo(), reqRef);
    }

    private String validateIdempotencyKey(String key) {
        if (key == null || key.isBlank()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "IDEMPOTENCY_KEY_REQUIRED",
                    "Thiếu header Idempotency-Key bắt buộc để chống thanh toán trùng lặp"
            );
        }
        String trimmed = key.trim();
        if (trimmed.length() > 64) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "IDEMPOTENCY_KEY_TOO_LONG",
                    "Idempotency-Key tối đa 64 ký tự"
            );
        }
        return trimmed;
    }

    private BigDecimal resolveNonCashThreshold() {
        return configRepository.findById("non_cash_payment_threshold_vnd")
                .map(SystemConfiguration::getConfigValue)
                .map(v -> {
                    try {
                        return new BigDecimal(v.trim());
                    } catch (NumberFormatException ex) {
                        return DEFAULT_NON_CASH_THRESHOLD;
                    }
                })
                .orElse(DEFAULT_NON_CASH_THRESHOLD);
    }

    private PaymentResponse toResponse(Payment p, Invoice inv, boolean replay) {
        List<PaymentResponse> list = mapList(List.of(p), inv != null ? Map.of(inv.getId(), inv) : Map.of());
        PaymentResponse r = list.get(0);
        if (!replay) return r;
        return new PaymentResponse(
                r.paymentId(), r.invoiceId(), r.invoiceSeries(), r.invoiceNumber(), r.sellerName(),
                r.paymentDate(), r.amount(), r.paymentMethod(), r.supplierBankAccountId(), r.bankAccountDisplay(),
                r.referenceNo(), r.status(), r.warningAcknowledged(), r.voidReason(), r.voidedBy(), r.voidedByName(),
                r.voidedAt(), r.idempotencyKey(), r.createdBy(), r.createdByName(), r.createdAt(), true,
                r.invoicePaymentSummary()
        );
    }

    private List<PaymentResponse> mapList(List<Payment> payments, Map<UUID, Invoice> invoiceMap) {
        Set<UUID> userIds = payments.stream()
                .flatMap(p -> java.util.stream.Stream.of(p.getCreatedBy(), p.getVoidedBy()))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> userNames = userIds.isEmpty() ? Map.of()
                : userRepository.findAllById(userIds).stream().collect(Collectors.toMap(User::getId, User::getFullName));

        Set<UUID> bankIds = payments.stream()
                .map(Payment::getSupplierBankAccountId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> bankDisplays = bankIds.isEmpty() ? Map.of()
                : bankAccountRepository.findAllById(bankIds).stream()
                .collect(Collectors.toMap(
                        SupplierBankAccount::getId,
                        b -> b.getAccountNumber() + " — " + b.getBankName()
                ));

        return payments.stream().map(p -> {
            Invoice inv = invoiceMap.get(p.getInvoiceId());
            InvoicePaymentSummary summary = inv != null ? new InvoicePaymentSummary(
                    inv.getId(),
                    inv.getTotalAmount(),
                    inv.getPaidAmount(),
                    inv.getRemainingAmount(),
                    inv.getPaymentStatus(),
                    InvoiceDtos.computeIsOverdue(inv)
            ) : null;

            return new PaymentResponse(
                    p.getId(),
                    p.getInvoiceId(),
                    inv != null ? inv.getInvoiceSeries() : null,
                    inv != null ? inv.getInvoiceNumber() : null,
                    inv != null ? inv.getSellerNameRaw() : null,
                    p.getPaymentDate(),
                    p.getAmount(),
                    p.getPaymentMethod(),
                    p.getSupplierBankAccountId(),
                    p.getSupplierBankAccountId() != null ? bankDisplays.get(p.getSupplierBankAccountId()) : null,
                    p.getReferenceNo(),
                    p.getStatus(),
                    p.isWarningAcknowledged(),
                    p.getVoidReason(),
                    p.getVoidedBy(),
                    p.getVoidedBy() != null ? userNames.getOrDefault(p.getVoidedBy(), "Hệ thống") : null,
                    p.getVoidedAt(),
                    p.getIdempotencyKey(),
                    p.getCreatedBy(),
                    userNames.getOrDefault(p.getCreatedBy(), "Hệ thống"),
                    p.getCreatedAt(),
                    false,
                    summary
            );
        }).toList();
    }
}
