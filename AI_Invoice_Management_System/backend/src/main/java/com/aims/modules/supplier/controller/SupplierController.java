package com.aims.modules.supplier.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.supplier.dto.SupplierDtos.BankAccountResponse;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.supplier.dto.SupplierDtos.SaveBankAccountRequest;
import com.aims.modules.supplier.dto.SupplierDtos.SaveSupplierRequest;
import com.aims.modules.supplier.dto.SupplierDtos.SupplierDetailResponse;
import com.aims.modules.supplier.dto.SupplierDtos.SupplierSummaryResponse;
import com.aims.modules.supplier.dto.SupplierDtos.UpdateSupplierStatusRequest;
import com.aims.modules.supplier.dto.SupplierDtos.VerifyBankAccountRequest;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.service.SupplierService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class SupplierController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("name", "createdAt", "updatedAt", "defaultPaymentTermsDays", "status");

    private final SupplierService supplierService;

    public SupplierController(SupplierService supplierService) {
        this.supplierService = supplierService;
    }

    @GetMapping("/suppliers")
    public ApiResponse<PageResponse<SupplierSummaryResponse>> listSuppliers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) SupplierStatus status,
            @RequestParam(required = false) SupplierType type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        String safeSort = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "createdAt";
        Sort sort = "asc".equalsIgnoreCase(sortDir) ? Sort.by(safeSort).ascending() : Sort.by(safeSort).descending();

        return ApiResponse.ok(supplierService.listSuppliers(q, status, type, PageRequest.of(safePage, safeSize, sort)));
    }

    @GetMapping("/suppliers/{id}")
    public ApiResponse<SupplierDetailResponse> getSupplier(@PathVariable UUID id) {
        return ApiResponse.ok(supplierService.getSupplierDetail(id));
    }

    @PostMapping("/suppliers")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<SupplierDetailResponse>> createSupplier(
            @Valid @RequestBody SaveSupplierRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        SupplierDetailResponse created = supplierService.createSupplier(request, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Tạo nhà cung cấp thành công", created));
    }

    @PutMapping("/suppliers/{id}")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<SupplierDetailResponse> updateSupplier(
            @PathVariable UUID id,
            @Valid @RequestBody SaveSupplierRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật nhà cung cấp thành công",
                supplierService.updateSupplier(id, request, principal.getId(), principal.getRole().name())
        );
    }

    @PatchMapping("/suppliers/{id}/status")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<SupplierDetailResponse> updateSupplierStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateSupplierStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật trạng thái nhà cung cấp thành công",
                supplierService.updateSupplierStatus(id, request, principal.getId(), principal.getRole())
        );
    }

    @GetMapping("/suppliers/{supplierId}/bank-accounts")
    public ApiResponse<List<BankAccountResponse>> listBankAccounts(@PathVariable UUID supplierId) {
        return ApiResponse.ok(supplierService.listBankAccounts(supplierId));
    }

    @PostMapping("/suppliers/{supplierId}/bank-accounts")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ResponseEntity<ApiResponse<BankAccountResponse>> addBankAccount(
            @PathVariable UUID supplierId,
            @Valid @RequestBody SaveBankAccountRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BankAccountResponse created = supplierService.addBankAccount(supplierId, request, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm tài khoản ngân hàng thành công (chờ Quản lý xác minh)", created));
    }

    @PutMapping("/supplier-bank-accounts/{bankId}")
    @PreAuthorize("hasRole('ACCOUNTANT')")
    public ApiResponse<BankAccountResponse> updateBankAccount(
            @PathVariable UUID bankId,
            @Valid @RequestBody SaveBankAccountRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật tài khoản ngân hàng thành công",
                supplierService.updateBankAccount(bankId, request, principal.getId(), principal.getRole().name())
        );
    }

    @PatchMapping("/supplier-bank-accounts/{bankId}/verify")
    @PreAuthorize("hasRole('MANAGER')")
    public ApiResponse<BankAccountResponse> verifyBankAccount(
            @PathVariable UUID bankId,
            @Valid @RequestBody VerifyBankAccountRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Xác minh tài khoản ngân hàng thành công",
                supplierService.verifyBankAccount(bankId, request, principal.getId(), principal.getRole().name())
        );
    }
}
