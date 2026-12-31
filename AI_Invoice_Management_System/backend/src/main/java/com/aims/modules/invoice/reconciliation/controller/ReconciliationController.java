package com.aims.modules.invoice.reconciliation.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.HandleAlertRequest;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.InvoiceReconciliationResponse;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.ReconciliationAlertResponse;
import com.aims.modules.invoice.reconciliation.entity.AlertSeverity;
import com.aims.modules.invoice.reconciliation.entity.AlertStatus;
import com.aims.modules.invoice.reconciliation.entity.BlockingPolicy;
import com.aims.modules.invoice.reconciliation.entity.ReconciliationLayer;
import com.aims.modules.invoice.reconciliation.service.ReconciliationService;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ReconciliationController {

    private final ReconciliationService reconciliationService;

    public ReconciliationController(ReconciliationService reconciliationService) {
        this.reconciliationService = reconciliationService;
    }

    @PostMapping({"/invoices/{invoiceId}/reconciliation", "/invoices/{invoiceId}/reconciliation/rerun"})
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<InvoiceReconciliationResponse> runReconciliation(
            @PathVariable UUID invoiceId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã chạy đối soát 3 lớp cho hóa đơn",
                reconciliationService.runReconciliation(invoiceId, principal.getId(), principal.getRole().name())
        );
    }

    @GetMapping("/invoices/{invoiceId}/reconciliation")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<InvoiceReconciliationResponse> getInvoiceReconciliation(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(reconciliationService.getInvoiceReconciliation(invoiceId));
    }

    @GetMapping({"/reconciliation/alerts", "/reconciliation-alerts"})
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<PageResponse<ReconciliationAlertResponse>> listAlerts(
            @RequestParam(required = false) AlertSeverity severity,
            @RequestParam(required = false) AlertStatus status,
            @RequestParam(required = false) ReconciliationLayer layer,
            @RequestParam(required = false) BlockingPolicy blockingPolicy,
            @RequestParam(required = false) String ruleCode,
            @RequestParam(required = false) UUID invoiceId,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );
        return ApiResponse.ok(reconciliationService.listAlerts(
                severity, status, layer, blockingPolicy, ruleCode, invoiceId, query, pageable
        ));
    }

    @GetMapping({"/reconciliation/alerts/{alertId}", "/reconciliation-alerts/{alertId}"})
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<ReconciliationAlertResponse> getAlertDetail(@PathVariable UUID alertId) {
        return ApiResponse.ok(reconciliationService.getAlertDetail(alertId));
    }

    @PostMapping("/reconciliation-alerts/{alertId}/handle")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<ReconciliationAlertResponse> handleAlert(
            @PathVariable UUID alertId,
            @Valid @RequestBody HandleAlertRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã cập nhật trạng thái xử lý cảnh báo đối soát",
                reconciliationService.handleAlert(alertId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PatchMapping("/reconciliation/alerts/{alertId}/resolve")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<ReconciliationAlertResponse> resolveAlertAlias(
            @PathVariable UUID alertId,
            @Valid @RequestBody HandleAlertRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return handleAlert(alertId, request, principal);
    }
}
