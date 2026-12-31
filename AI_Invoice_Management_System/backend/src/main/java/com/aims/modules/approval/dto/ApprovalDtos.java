package com.aims.modules.approval.dto;

import com.aims.modules.approval.entity.ApprovalDecision;
import com.aims.modules.approval.entity.ApprovalRule;
import com.aims.modules.approval.entity.ApprovalStep;
import com.aims.modules.invoice.entity.ApprovalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ApprovalDtos {

    private ApprovalDtos() {
    }

    public record DecisionRequest(
            String reason
    ) {
    }

    public record ApprovalRuleResponse(
            UUID id,
            String ruleName,
            BigDecimal minAmount,
            BigDecimal maxAmount,
            int stepOrder,
            String approverRole,
            boolean active
    ) {
        public static ApprovalRuleResponse from(ApprovalRule r) {
            return new ApprovalRuleResponse(
                    r.getId(),
                    r.getRuleName(),
                    r.getMinAmount(),
                    r.getMaxAmount(),
                    r.getStepOrder(),
                    r.getApproverRole(),
                    r.isActive()
            );
        }
    }

    public record ApprovalStepResponse(
            UUID id,
            UUID invoiceId,
            int submissionRound,
            int stepOrder,
            String requiredRole,
            ApprovalDecision decision,
            UUID approverId,
            String approverName,
            String reason,
            Instant decidedAt,
            Instant createdAt
    ) {
        public static ApprovalStepResponse from(ApprovalStep s, String approverName) {
            return new ApprovalStepResponse(
                    s.getId(),
                    s.getInvoiceId(),
                    s.getSubmissionRound(),
                    s.getStepOrder(),
                    s.getRequiredRole(),
                    s.getDecision(),
                    s.getApproverId(),
                    approverName,
                    s.getReason(),
                    s.getDecidedAt(),
                    s.getCreatedAt()
            );
        }
    }

    public record InvoiceApprovalHistoryResponse(
            UUID invoiceId,
            ApprovalStatus approvalStatus,
            int currentRound,
            Integer currentPendingStepOrder,
            int totalStepsInCurrentRound,
            UUID submittedBy,
            String submittedByName,
            UUID approvedBy,
            String approvedByName,
            Instant approvedAt,
            List<ApprovalStepResponse> steps
    ) {
    }
}
