package com.aims.modules.ai.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.ai.dto.AiExtractionDtos.AiExtractionResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.AiJobStatusResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.ApplyExtractionRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.EvaluateFieldsRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.FieldEvaluationResponse;
import com.aims.modules.ai.dto.AiExtractionDtos.TriggerExtractionRequest;
import com.aims.modules.ai.service.AiExtractionService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import jakarta.validation.Valid;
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
public class AiExtractionController {

    private final AiExtractionService aiExtractionService;

    public AiExtractionController(AiExtractionService aiExtractionService) {
        this.aiExtractionService = aiExtractionService;
    }

    @PostMapping({"/invoices/{invoiceId}/ai-extraction", "/invoices/{invoiceId}/ai-extraction/retry"})
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<AiExtractionResponse> triggerExtraction(
            @PathVariable UUID invoiceId,
            @RequestBody(required = false) TriggerExtractionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        AiExtractionResponse res = aiExtractionService.triggerExtraction(
                invoiceId, request, principal.getId(), principal.getRole().name()
        );
        return ApiResponse.ok("Đã thực hiện trích xuất AI cho hóa đơn", res);
    }

    @GetMapping("/invoices/{invoiceId}/ai-extraction")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<AiExtractionResponse> getLatestExtraction(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(aiExtractionService.getLatestExtraction(invoiceId));
    }

    @GetMapping("/invoices/{invoiceId}/ai-extraction/history")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<List<AiExtractionResponse>> getExtractionHistory(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(aiExtractionService.getExtractionHistory(invoiceId));
    }

    @GetMapping("/ai-extraction/jobs/{jobId}")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<AiJobStatusResponse> getJobStatus(@PathVariable UUID jobId) {
        return ApiResponse.ok(aiExtractionService.getJobStatus(jobId));
    }

    @PostMapping("/invoices/{invoiceId}/ai-extraction/evaluate")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<List<FieldEvaluationResponse>> evaluateFields(
            @PathVariable UUID invoiceId,
            @Valid @RequestBody EvaluateFieldsRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã lưu đánh giá độ chính xác trường dữ liệu AI",
                aiExtractionService.evaluateFields(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/invoices/{invoiceId}/ai-extraction/apply")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<InvoiceDetailResponse> applyExtraction(
            @PathVariable UUID invoiceId,
            @Valid @RequestBody ApplyExtractionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã áp dụng dữ liệu đã rà soát vào hóa đơn và chạy đối soát tự động",
                aiExtractionService.applyExtractionToInvoice(invoiceId, request, principal.getId(), principal.getRole().name())
        );
    }
}
