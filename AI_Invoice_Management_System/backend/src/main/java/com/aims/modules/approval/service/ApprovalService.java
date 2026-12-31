package com.aims.modules.approval.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.approval.dto.ApprovalDtos.ApprovalRuleResponse;
import com.aims.modules.approval.dto.ApprovalDtos.ApprovalStepResponse;
import com.aims.modules.approval.dto.ApprovalDtos.DecisionRequest;
import com.aims.modules.approval.dto.ApprovalDtos.InvoiceApprovalHistoryResponse;
import com.aims.modules.approval.entity.ApprovalDecision;
import com.aims.modules.approval.entity.ApprovalRule;
import com.aims.modules.approval.entity.ApprovalStep;
import com.aims.modules.approval.repository.ApprovalRuleRepository;
import com.aims.modules.approval.repository.ApprovalStepRepository;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.Invoice;
import com.aims.modules.invoice.entity.InvoiceRevision;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.InvoiceReconciliationResponse;
import com.aims.modules.invoice.reconciliation.service.ReconciliationService;
import com.aims.modules.invoice.repository.InvoiceRepository;
import com.aims.modules.invoice.repository.InvoiceRevisionRepository;
import com.aims.modules.invoice.service.InvoiceService;
import com.aims.modules.notification.service.NotificationService;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ApprovalService {

    private static final int MIN_REASON_LENGTH = 10;

    private final ApprovalRuleRepository ruleRepository;
    private final ApprovalStepRepository stepRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceRevisionRepository revisionRepository;
    private final UserRepository userRepository;
    private final InvoiceService invoiceService;
    private final ReconciliationService reconciliationService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public ApprovalService(
            ApprovalRuleRepository ruleRepository,
            ApprovalStepRepository stepRepository,
            InvoiceRepository invoiceRepository,
            InvoiceRevisionRepository revisionRepository,
            UserRepository userRepository,
            InvoiceService invoiceService,
            ReconciliationService reconciliationService,
            AuditService auditService,
            NotificationService notificationService,
            ObjectMapper objectMapper
    ) {
        this.ruleRepository = ruleRepository;
        this.stepRepository = stepRepository;
        this.invoiceRepository = invoiceRepository;
        this.revisionRepository = revisionRepository;
        this.userRepository = userRepository;
        this.invoiceService = invoiceService;
        this.reconciliationService = reconciliationService;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public InvoiceDetailResponse submitForApproval(UUID invoiceId, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);

        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_VOIDED", "Không thể trình duyệt hóa đơn đã hủy");
        }
        if (invoice.getProcessingStatus() != ProcessingStatus.VERIFIED) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "INVOICE_NOT_VERIFIED",
                    "Hóa đơn phải được Kế toán xác nhận dữ liệu (VERIFIED) trước khi trình duyệt"
            );
        }
        if (invoice.getApprovalStatus() != ApprovalStatus.NOT_SUBMITTED
                && invoice.getApprovalStatus() != ApprovalStatus.REVISION_REQUESTED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVALID_APPROVAL_STATE",
                    "Trạng thái phê duyệt hiện tại (" + invoice.getApprovalStatus() + ") không thể trình duyệt"
            );
        }

        // Gate 1: Run 3-layer reconciliation and enforce HARD_BLOCK / SOFT_OVERRIDE checks
        InvoiceReconciliationResponse rec = reconciliationService.runReconciliation(invoiceId, actorId, actorRole);
        if (rec.summary().openHardBlockCount() > 0) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "RECONCILIATION_HARD_BLOCK",
                    "Hóa đơn còn " + rec.summary().openHardBlockCount()
                            + " cảnh báo chặn cứng (HARD_BLOCK). Vui lòng khắc phục trước khi trình duyệt."
            );
        }
        if (rec.summary().openSoftOverrideCount() > 0) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "RECONCILIATION_SOFT_OVERRIDE_REQUIRED",
                    "Hóa đơn còn " + rec.summary().openSoftOverrideCount()
                            + " cảnh báo SOFT_OVERRIDE chưa có giải trình. Vui lòng giải trình trước khi trình duyệt."
            );
        }

        List<ApprovalRule> matchedRules = resolveMatchingRules(invoice.getTotalAmount());
        int nextRound = stepRepository.findMaxSubmissionRoundByInvoiceId(invoiceId) + 1;

        for (ApprovalRule rule : matchedRules) {
            ApprovalStep step = new ApprovalStep();
            step.setInvoiceId(invoiceId);
            step.setSubmissionRound(nextRound);
            step.setStepOrder(rule.getStepOrder());
            step.setRequiredRole(rule.getApproverRole());
            step.setDecision(ApprovalDecision.PENDING);
            stepRepository.save(step);
        }

        ApprovalStatus prev = invoice.getApprovalStatus();
        invoice.setApprovalStatus(ApprovalStatus.PENDING_APPROVAL);
        invoice.setSubmittedBy(actorId);
        invoice.setApprovedBy(null);
        invoice.setApprovedAt(null);
        invoiceRepository.saveAndFlush(invoice);

        InvoiceDetailResponse snapshot = invoiceService.getInvoiceDetail(invoiceId);
        String triggerEvent = nextRound > 1 ? "REVISION_RESUBMITTED" : "SUBMITTED";
        saveRevision(invoiceId, triggerEvent, snapshot, "Kế toán trình duyệt hóa đơn (Lượt #" + nextRound + ")", actorId);
        auditService.record(
                "APPROVAL",
                invoiceId.toString(),
                "SUBMIT_APPROVAL",
                true,
                actorId,
                actorRole,
                prev.name(),
                ApprovalStatus.PENDING_APPROVAL.name(),
                "Trình duyệt lượt #" + nextRound + " (" + matchedRules.size() + " cấp duyệt)"
        );
        String invLabel = invoiceLabel(invoice);
        notificationService.notifyRole(
                UserRole.MANAGER,
                actorId,
                "INVOICE_SUBMITTED",
                "Hóa đơn mới chờ phê duyệt: " + invLabel,
                "Kế toán vừa trình duyệt hóa đơn " + invLabel + " (Lượt #" + nextRound + "). Vui lòng xem xét và phê duyệt.",
                "INVOICE",
                invoiceId
        );
        return invoiceService.getInvoiceDetail(invoiceId);
    }

    @Transactional
    public InvoiceDetailResponse approveInvoice(UUID invoiceId, DecisionRequest req, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        ensurePendingApproval(invoice);
        enforceSeparationOfDuties(invoice, actorId);

        int currentRound = stepRepository.findMaxSubmissionRoundByInvoiceId(invoiceId);
        List<ApprovalStep> roundSteps = stepRepository
                .findByInvoiceIdAndSubmissionRoundOrderByStepOrderAscCreatedAtAsc(invoiceId, currentRound);

        ApprovalStep currentStep = roundSteps.stream()
                .filter(s -> s.getDecision() == ApprovalDecision.PENDING)
                .findFirst()
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.CONFLICT,
                        "NO_PENDING_STEP",
                        "Không có bước phê duyệt nào đang chờ xử lý"
                ));

        if (!currentStep.getRequiredRole().equalsIgnoreCase(actorRole)) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "APPROVER_ROLE_MISMATCH",
                    "Bước duyệt #" + currentStep.getStepOrder() + " yêu cầu vai trò " + currentStep.getRequiredRole()
            );
        }

        Instant now = Instant.now();
        currentStep.setDecision(ApprovalDecision.APPROVED);
        currentStep.setApproverId(actorId);
        currentStep.setReason(req != null && req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : null);
        currentStep.setDecidedAt(now);
        stepRepository.saveAndFlush(currentStep);

        boolean hasMorePending = roundSteps.stream()
                .anyMatch(s -> !s.getId().equals(currentStep.getId()) && s.getDecision() == ApprovalDecision.PENDING);

        if (!hasMorePending) {
            invoice.setApprovalStatus(ApprovalStatus.APPROVED);
            invoice.setApprovedBy(actorId);
            invoice.setApprovedAt(now);
            invoiceRepository.saveAndFlush(invoice);

            InvoiceDetailResponse snapshot = invoiceService.getInvoiceDetail(invoiceId);
            saveRevision(invoiceId, "APPROVED", snapshot,
                    currentStep.getReason() != null ? currentStep.getReason() : "Quản lý phê duyệt hoàn tất", actorId);

            String invLabel = invoiceLabel(invoice);
            UUID recipient = invoice.getSubmittedBy() != null ? invoice.getSubmittedBy() : invoice.getCreatedBy();
            notificationService.notifyUser(
                    recipient,
                    "INVOICE_APPROVED",
                    "Hóa đơn đã được phê duyệt: " + invLabel,
                    "Quản lý đã phê duyệt hóa đơn " + invLabel + ". Hóa đơn sẵn sàng ghi nhận thanh toán.",
                    "INVOICE",
                    invoiceId
            );
        }

        auditService.record(
                "APPROVAL",
                invoiceId.toString(),
                "APPROVE_INVOICE",
                true,
                actorId,
                actorRole,
                ApprovalStatus.PENDING_APPROVAL.name(),
                invoice.getApprovalStatus().name(),
                "Duyệt bước #" + currentStep.getStepOrder() + (currentStep.getReason() != null ? ": " + currentStep.getReason() : "")
        );

        return invoiceService.getInvoiceDetail(invoiceId);
    }

    @Transactional
    public InvoiceDetailResponse requestRevision(UUID invoiceId, DecisionRequest req, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        ensurePendingApproval(invoice);
        enforceSeparationOfDuties(invoice, actorId);
        String reason = requireReason(req, "Lý do yêu cầu chỉnh sửa phải có ít nhất " + MIN_REASON_LENGTH + " ký tự");

        ApprovalStep currentStep = findCurrentPendingStep(invoiceId);
        currentStep.setDecision(ApprovalDecision.REVISION_REQUESTED);
        currentStep.setApproverId(actorId);
        currentStep.setReason(reason);
        currentStep.setDecidedAt(Instant.now());
        stepRepository.saveAndFlush(currentStep);

        invoice.setApprovalStatus(ApprovalStatus.REVISION_REQUESTED);
        invoice.setProcessingStatus(ProcessingStatus.NEEDS_REVIEW);
        invoiceRepository.saveAndFlush(invoice);

        auditService.record(
                "APPROVAL",
                invoiceId.toString(),
                "REQUEST_REVISION",
                true,
                actorId,
                actorRole,
                ApprovalStatus.PENDING_APPROVAL.name(),
                ApprovalStatus.REVISION_REQUESTED.name(),
                reason
        );
        UUID revRecipient = invoice.getSubmittedBy() != null ? invoice.getSubmittedBy() : invoice.getCreatedBy();
        notificationService.notifyUser(
                revRecipient,
                "INVOICE_REVISION_REQUESTED",
                "Yêu cầu chỉnh sửa hóa đơn: " + invoiceLabel(invoice),
                "Quản lý yêu cầu chỉnh sửa hóa đơn " + invoiceLabel(invoice) + ". Lý do: " + reason,
                "INVOICE",
                invoiceId
        );
        return invoiceService.getInvoiceDetail(invoiceId);
    }

    @Transactional
    public InvoiceDetailResponse rejectInvoice(UUID invoiceId, DecisionRequest req, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        ensurePendingApproval(invoice);
        enforceSeparationOfDuties(invoice, actorId);
        String reason = requireReason(req, "Lý do từ chối hóa đơn phải có ít nhất " + MIN_REASON_LENGTH + " ký tự");

        ApprovalStep currentStep = findCurrentPendingStep(invoiceId);
        currentStep.setDecision(ApprovalDecision.REJECTED);
        currentStep.setApproverId(actorId);
        currentStep.setReason(reason);
        currentStep.setDecidedAt(Instant.now());
        stepRepository.saveAndFlush(currentStep);

        invoice.setApprovalStatus(ApprovalStatus.REJECTED);
        invoiceRepository.saveAndFlush(invoice);

        auditService.record(
                "APPROVAL",
                invoiceId.toString(),
                "REJECT_INVOICE",
                true,
                actorId,
                actorRole,
                ApprovalStatus.PENDING_APPROVAL.name(),
                ApprovalStatus.REJECTED.name(),
                reason
        );
        UUID rejRecipient = invoice.getSubmittedBy() != null ? invoice.getSubmittedBy() : invoice.getCreatedBy();
        notificationService.notifyUser(
                rejRecipient,
                "INVOICE_REJECTED",
                "Hóa đơn bị từ chối: " + invoiceLabel(invoice),
                "Quản lý đã từ chối hóa đơn " + invoiceLabel(invoice) + ". Lý do: " + reason,
                "INVOICE",
                invoiceId
        );
        return invoiceService.getInvoiceDetail(invoiceId);
    }

    @Transactional
    public InvoiceDetailResponse revokeApproval(UUID invoiceId, DecisionRequest req, UUID actorId, String actorRole) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        if (invoice.getApprovalStatus() != ApprovalStatus.APPROVED) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVOICE_NOT_APPROVED",
                    "Chỉ có thể thu hồi phê duyệt đối với hóa đơn đang ở trạng thái APPROVED"
            );
        }
        if (invoice.getPaymentStatus() != PaymentStatus.UNPAID
                || (invoice.getPaidAmount() != null && invoice.getPaidAmount().compareTo(BigDecimal.ZERO) > 0)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVOICE_HAS_PAYMENTS",
                    "Không thể thu hồi phê duyệt hóa đơn đã phát sinh thanh toán. Vui lòng hủy toàn bộ bút toán thanh toán trước."
            );
        }
        String reason = requireReason(req, "Lý do thu hồi phê duyệt phải có ít nhất " + MIN_REASON_LENGTH + " ký tự");

        int currentRound = Math.max(1, stepRepository.findMaxSubmissionRoundByInvoiceId(invoiceId));
        ApprovalStep revokeStep = new ApprovalStep();
        revokeStep.setInvoiceId(invoiceId);
        revokeStep.setSubmissionRound(currentRound);
        revokeStep.setStepOrder(99);
        revokeStep.setRequiredRole(actorRole);
        revokeStep.setDecision(ApprovalDecision.REVOKED);
        revokeStep.setApproverId(actorId);
        revokeStep.setReason(reason);
        revokeStep.setDecidedAt(Instant.now());
        stepRepository.saveAndFlush(revokeStep);

        invoice.setApprovalStatus(ApprovalStatus.REVISION_REQUESTED);
        invoice.setProcessingStatus(ProcessingStatus.NEEDS_REVIEW);
        invoice.setApprovedBy(null);
        invoice.setApprovedAt(null);
        invoiceRepository.saveAndFlush(invoice);

        InvoiceDetailResponse snapshot = invoiceService.getInvoiceDetail(invoiceId);
        saveRevision(invoiceId, "REVOKED", snapshot, reason, actorId);
        auditService.record(
                "APPROVAL",
                invoiceId.toString(),
                "REVOKE_APPROVAL",
                true,
                actorId,
                actorRole,
                ApprovalStatus.APPROVED.name(),
                ApprovalStatus.REVISION_REQUESTED.name(),
                reason
        );
        UUID revokeRecipient = invoice.getSubmittedBy() != null ? invoice.getSubmittedBy() : invoice.getCreatedBy();
        notificationService.notifyUser(
                revokeRecipient,
                "APPROVAL_REVOKED",
                "Phê duyệt hóa đơn đã bị thu hồi: " + invoiceLabel(invoice),
                "Quản lý đã thu hồi phê duyệt hóa đơn " + invoiceLabel(invoice) + ". Lý do: " + reason,
                "INVOICE",
                invoiceId
        );
        return invoiceService.getInvoiceDetail(invoiceId);
    }

    @Transactional(readOnly = true)
    public InvoiceApprovalHistoryResponse getApprovalHistory(UUID invoiceId) {
        Invoice invoice = findInvoiceOrThrow(invoiceId);
        List<ApprovalStep> steps = stepRepository.findByInvoiceIdOrderBySubmissionRoundDescStepOrderAscCreatedAtAsc(invoiceId);
        int currentRound = steps.stream().mapToInt(ApprovalStep::getSubmissionRound).max().orElse(0);

        List<ApprovalStep> currentRoundSteps = steps.stream()
                .filter(s -> s.getSubmissionRound() == currentRound && s.getDecision() != ApprovalDecision.REVOKED)
                .toList();
        Integer pendingStepOrder = currentRoundSteps.stream()
                .filter(s -> s.getDecision() == ApprovalDecision.PENDING)
                .map(ApprovalStep::getStepOrder)
                .min(Comparator.naturalOrder())
                .orElse(null);

        Set<UUID> userIds = steps.stream().map(ApprovalStep::getApproverId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (invoice.getSubmittedBy() != null) userIds.add(invoice.getSubmittedBy());
        if (invoice.getApprovedBy() != null) userIds.add(invoice.getApprovedBy());
        Map<UUID, String> userNames = userIds.isEmpty() ? Map.of()
                : userRepository.findAllById(userIds).stream().collect(Collectors.toMap(User::getId, User::getFullName));

        List<ApprovalStepResponse> stepDtos = steps.stream()
                .map(s -> ApprovalStepResponse.from(
                        s,
                        s.getApproverId() != null ? userNames.getOrDefault(s.getApproverId(), "Hệ thống") : null
                ))
                .toList();

        return new InvoiceApprovalHistoryResponse(
                invoiceId,
                invoice.getApprovalStatus(),
                currentRound,
                pendingStepOrder,
                currentRoundSteps.size(),
                invoice.getSubmittedBy(),
                invoice.getSubmittedBy() != null ? userNames.get(invoice.getSubmittedBy()) : null,
                invoice.getApprovedBy(),
                invoice.getApprovedBy() != null ? userNames.get(invoice.getApprovedBy()) : null,
                invoice.getApprovedAt(),
                stepDtos
        );
    }

    @Transactional(readOnly = true)
    public List<ApprovalRuleResponse> listActiveRules() {
        return ruleRepository.findByActiveTrueOrderByStepOrderAscMinAmountAsc().stream()
                .map(ApprovalRuleResponse::from)
                .toList();
    }

    private List<ApprovalRule> resolveMatchingRules(BigDecimal totalAmount) {
        BigDecimal amt = totalAmount != null ? totalAmount : BigDecimal.ZERO;
        List<ApprovalRule> matched = ruleRepository.findByActiveTrueOrderByStepOrderAscMinAmountAsc().stream()
                .filter(r -> amt.compareTo(r.getMinAmount()) >= 0
                        && (r.getMaxAmount() == null || amt.compareTo(r.getMaxAmount()) <= 0))
                .toList();
        if (matched.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "NO_APPROVAL_RULE_MATCHED",
                    "Chưa có quy tắc phê duyệt (approval_rules) nào phù hợp với giá trị hóa đơn"
            );
        }
        // Deduplicate by stepOrder preserving ordered workflow steps
        Map<Integer, ApprovalRule> byStep = new LinkedHashMap<>();
        for (ApprovalRule r : matched) {
            byStep.putIfAbsent(r.getStepOrder(), r);
        }
        return List.copyOf(byStep.values());
    }

    private void ensurePendingApproval(Invoice invoice) {
        if (invoice.getProcessingStatus() == ProcessingStatus.VOIDED) {
            throw new BusinessException(HttpStatus.CONFLICT, "INVOICE_VOIDED", "Hóa đơn đã bị hủy");
        }
        if (invoice.getApprovalStatus() != ApprovalStatus.PENDING_APPROVAL) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "INVOICE_NOT_PENDING_APPROVAL",
                    "Hóa đơn không ở trạng thái chờ phê duyệt (PENDING_APPROVAL)"
            );
        }
    }

    private void enforceSeparationOfDuties(Invoice invoice, UUID actorId) {
        if (actorId.equals(invoice.getCreatedBy()) || actorId.equals(invoice.getSubmittedBy())) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "SOD_SELF_APPROVAL_FORBIDDEN",
                    "Vi phạm nguyên tắc phân tách nhiệm vụ (SoD): Người tạo hoặc người trình duyệt không được tự phê duyệt hóa đơn của chính mình"
            );
        }
    }

    private ApprovalStep findCurrentPendingStep(UUID invoiceId) {
        int currentRound = stepRepository.findMaxSubmissionRoundByInvoiceId(invoiceId);
        return stepRepository
                .findByInvoiceIdAndSubmissionRoundOrderByStepOrderAscCreatedAtAsc(invoiceId, currentRound)
                .stream()
                .filter(s -> s.getDecision() == ApprovalDecision.PENDING)
                .findFirst()
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.CONFLICT,
                        "NO_PENDING_STEP",
                        "Không tìm thấy bước phê duyệt đang chờ xử lý"
                ));
    }

    private String requireReason(DecisionRequest req, String errorMessage) {
        String reason = req != null && req.reason() != null ? req.reason().trim() : "";
        if (reason.length() < MIN_REASON_LENGTH) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "REASON_REQUIRED", errorMessage);
        }
        return reason;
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

    private String invoiceLabel(Invoice inv) {
        if (inv.getInvoiceSeries() != null && inv.getInvoiceNumber() != null) {
            return inv.getInvoiceSeries() + "/" + inv.getInvoiceNumber();
        }
        return "#" + inv.getId().toString().substring(0, 8);
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException ex) {
            return "{}";
        }
    }
}
