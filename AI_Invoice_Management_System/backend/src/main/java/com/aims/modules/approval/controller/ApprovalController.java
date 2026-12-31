package com.aims.modules.approval.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.approval.dto.ApprovalDtos.ApprovalRuleResponse;
import com.aims.modules.approval.dto.ApprovalDtos.DecisionRequest;
import com.aims.modules.approval.dto.ApprovalDtos.InvoiceApprovalHistoryResponse;
import com.aims.modules.approval.service.ApprovalService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ApprovalController {

    private final ApprovalService approvalService;

    public ApprovalController(ApprovalService approvalService) {
        this.approvalService = approvalService;
    }

    @PostMapping("/invoices/{invoiceId}/submit")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<InvoiceDetailResponse> submitForApproval(
            @PathVariable UUID invoiceId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã trình duyệt hóa đơn thành công",
                approvalService.submitForApproval(invoiceId, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/invoices/{invoiceId}/approve")
    @PreAuthorize("hasRole('MANAGER')")
    public ApiResponse<InvoiceDetailResponse> approveInvoice(
            @PathVariable UUID invoiceId,
            @RequestBody(required = false) DecisionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã phê duyệt hóa đơn",
                approvalService.approveInvoice(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/invoices/{invoiceId}/request-revision")
    @PreAuthorize("hasRole('MANAGER')")
    public ApiResponse<InvoiceDetailResponse> requestRevision(
            @PathVariable UUID invoiceId,
            @RequestBody DecisionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã yêu cầu kế toán chỉnh sửa hóa đơn",
                approvalService.requestRevision(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/invoices/{invoiceId}/reject")
    @PreAuthorize("hasRole('MANAGER')")
    public ApiResponse<InvoiceDetailResponse> rejectInvoice(
            @PathVariable UUID invoiceId,
            @RequestBody DecisionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã từ chối hóa đơn",
                approvalService.rejectInvoice(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/invoices/{invoiceId}/revoke-approval")
    @PreAuthorize("hasRole('MANAGER')")
    public ApiResponse<InvoiceDetailResponse> revokeApproval(
            @PathVariable UUID invoiceId,
            @RequestBody DecisionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã thu hồi phê duyệt hóa đơn và chuyển về trạng thái yêu cầu sửa",
                approvalService.revokeApproval(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }

    @GetMapping("/invoices/{invoiceId}/approvals")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<InvoiceApprovalHistoryResponse> getApprovalHistory(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(approvalService.getApprovalHistory(invoiceId));
    }

    @GetMapping("/approval-rules")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT', 'MANAGER')")
    public ApiResponse<List<ApprovalRuleResponse>> listApprovalRules() {
        return ApiResponse.ok(approvalService.listActiveRules());
    }
}
