package com.aims.modules.payment.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.payment.dto.PaymentDtos.CreatePaymentRequest;
import com.aims.modules.payment.dto.PaymentDtos.PaymentResponse;
import com.aims.modules.payment.dto.PaymentDtos.VoidPaymentRequest;
import com.aims.modules.payment.entity.PaymentMethod;
import com.aims.modules.payment.entity.PaymentRecordStatus;
import com.aims.modules.payment.service.PaymentService;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/invoices/{invoiceId}/payments")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<PaymentResponse>> createPayment(
            @PathVariable UUID invoiceId,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreatePaymentRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        PaymentResponse res = paymentService.createPayment(
                invoiceId, idempotencyKey, request, principal.getId(), principal.getRole().name()
        );
        HttpStatus status = res.idempotentReplay() ? HttpStatus.OK : HttpStatus.CREATED;
        String msg = res.idempotentReplay()
                ? "Giao dịch thanh toán đã được ghi nhận trước đó (Idempotent replay)"
                : "Đã ghi nhận thanh toán thành công";
        return ResponseEntity.status(status).body(ApiResponse.ok(msg, res));
    }

    @GetMapping("/invoices/{invoiceId}/payments")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<List<PaymentResponse>> listInvoicePayments(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(paymentService.listPaymentsByInvoice(invoiceId));
    }

    @GetMapping("/payments")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<PageResponse<PaymentResponse>> listAllPayments(
            @RequestParam(required = false) UUID invoiceId,
            @RequestParam(required = false) PaymentRecordStatus status,
            @RequestParam(required = false) PaymentMethod paymentMethod,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );
        return ApiResponse.ok(paymentService.listAllPayments(invoiceId, status, paymentMethod, query, pageable));
    }

    @PostMapping("/payments/{paymentId}/void")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<PaymentResponse> voidPayment(
            @PathVariable UUID paymentId,
            @Valid @RequestBody VoidPaymentRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Đã hủy bút toán thanh toán (VOIDED) và tính lại số dư công nợ",
                paymentService.voidPayment(paymentId, request, principal.getId(), principal.getRole().name())
        );
    }
}
