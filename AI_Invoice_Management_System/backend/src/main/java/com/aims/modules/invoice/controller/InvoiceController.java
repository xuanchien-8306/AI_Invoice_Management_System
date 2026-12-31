package com.aims.modules.invoice.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.file.dto.FileDtos.InvoiceFileResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceDetailResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceSummaryResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.RevisionResponse;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.VoidInvoiceRequest;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.invoice.entity.PaymentStatus;
import com.aims.modules.invoice.entity.ProcessingStatus;
import com.aims.modules.invoice.service.InvoiceService;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/invoices")
public class InvoiceController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("createdAt", "updatedAt", "issueDate", "dueDate", "totalAmount");

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<InvoiceDetailResponse>> uploadInvoice(
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) InvoiceType invoiceType,
            @RequestParam(required = false) UUID supplierId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        InvoiceDetailResponse created = invoiceService.uploadInvoice(
                file, invoiceType, supplierId, principal.getId(), principal.getRole().name()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tải lên hóa đơn thành công", created));
    }

    @PostMapping(value = "/{id}/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<InvoiceFileResponse>> attachFile(
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        InvoiceFileResponse uploaded = invoiceService.attachFileToInvoice(id, file, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đính kèm tệp hóa đơn thành công", uploaded));
    }

    @PostMapping
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<InvoiceDetailResponse>> createInvoice(
            @Valid @RequestBody SaveInvoiceRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        InvoiceDetailResponse created = invoiceService.createInvoice(request, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo hóa đơn thành công", created));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<PageResponse<InvoiceSummaryResponse>> listInvoices(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProcessingStatus processingStatus,
            @RequestParam(required = false) ApprovalStatus approvalStatus,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) Boolean onlyOverdue,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate issueDateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate issueDateTo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        String safeSort = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "createdAt";
        Sort sort = "asc".equalsIgnoreCase(sortDir) ? Sort.by(safeSort).ascending() : Sort.by(safeSort).descending();

        return ApiResponse.ok(invoiceService.listInvoices(
                q, processingStatus, approvalStatus, paymentStatus, supplierId, onlyOverdue,
                issueDateFrom, issueDateTo, PageRequest.of(safePage, safeSize, sort)
        ));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<InvoiceDetailResponse> getInvoice(@PathVariable UUID id) {
        return ApiResponse.ok(invoiceService.getInvoiceDetail(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<InvoiceDetailResponse> updateInvoice(
            @PathVariable UUID id,
            @Valid @RequestBody SaveInvoiceRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật hóa đơn thành công",
                invoiceService.updateInvoice(id, request, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/{id}/verify")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<InvoiceDetailResponse> verifyInvoice(
            @PathVariable UUID id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Xác nhận dữ liệu hóa đơn thành công (VERIFIED)",
                invoiceService.verifyInvoice(id, principal.getId(), principal.getRole().name())
        );
    }

    @PostMapping("/{id}/void")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<InvoiceDetailResponse> voidInvoice(
            @PathVariable UUID id,
            @Valid @RequestBody VoidInvoiceRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Hủy hóa đơn thành công (VOIDED)",
                invoiceService.voidInvoice(id, request.reason(), principal.getId(), principal.getRole())
        );
    }

    @GetMapping("/{id}/revisions")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<List<RevisionResponse>> listRevisions(@PathVariable UUID id) {
        return ApiResponse.ok(invoiceService.listRevisions(id));
    }
}
