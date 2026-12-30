package com.aims.config.settings.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.config.settings.dto.SettingsDtos.CompanyProfileResponse;
import com.aims.config.settings.dto.SettingsDtos.ExpenseCategoryResponse;
import com.aims.config.settings.dto.SettingsDtos.SaveExpenseCategoryRequest;
import com.aims.config.settings.dto.SettingsDtos.SaveTaxRateRequest;
import com.aims.config.settings.dto.SettingsDtos.SystemConfigurationResponse;
import com.aims.config.settings.dto.SettingsDtos.TaxRateResponse;
import com.aims.config.settings.dto.SettingsDtos.ToggleActiveRequest;
import com.aims.config.settings.dto.SettingsDtos.UpdateCompanyProfileRequest;
import com.aims.config.settings.dto.SettingsDtos.UpdateConfigurationRequest;
import com.aims.config.settings.service.SettingsService;
import jakarta.validation.Valid;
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
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class SettingsController {

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping("/company-profile")
    public ApiResponse<CompanyProfileResponse> getCompanyProfile() {
        return ApiResponse.ok(settingsService.getCompanyProfile());
    }

    @PutMapping("/company-profile")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<CompanyProfileResponse> updateCompanyProfile(
            @Valid @RequestBody UpdateCompanyProfileRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật thông tin doanh nghiệp thành công",
                settingsService.updateCompanyProfile(request, principal.getId(), principal.getRole().name())
        );
    }

    @GetMapping("/configurations")
    public ApiResponse<List<SystemConfigurationResponse>> listConfigurations() {
        return ApiResponse.ok(settingsService.listConfigurations());
    }

    @PutMapping("/configurations/{key}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<SystemConfigurationResponse> updateConfiguration(
            @PathVariable String key,
            @Valid @RequestBody UpdateConfigurationRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật tham số hệ thống thành công",
                settingsService.updateConfiguration(key, request.configValue(), principal.getId(), principal.getRole().name())
        );
    }

    @GetMapping("/tax-rates")
    public ApiResponse<List<TaxRateResponse>> listTaxRates(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active
    ) {
        return ApiResponse.ok(settingsService.listTaxRates(q, active));
    }

    @PostMapping("/tax-rates")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<TaxRateResponse>> createTaxRate(
            @Valid @RequestBody SaveTaxRateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        TaxRateResponse created = settingsService.createTaxRate(request, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm mức thuế suất thành công", created));
    }

    @PutMapping("/tax-rates/{code}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TaxRateResponse> updateTaxRate(
            @PathVariable String code,
            @Valid @RequestBody SaveTaxRateRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật mức thuế suất thành công",
                settingsService.updateTaxRate(code, request, principal.getId(), principal.getRole().name())
        );
    }

    @PatchMapping("/tax-rates/{code}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<TaxRateResponse> toggleTaxRate(
            @PathVariable String code,
            @RequestBody ToggleActiveRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật trạng thái thuế suất thành công",
                settingsService.toggleTaxRate(code, request.active(), principal.getId(), principal.getRole().name())
        );
    }

    @GetMapping("/expense-categories")
    public ApiResponse<List<ExpenseCategoryResponse>> listExpenseCategories(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active
    ) {
        return ApiResponse.ok(settingsService.listExpenseCategories(q, active));
    }

    @PostMapping("/expense-categories")
    @PreAuthorize("hasAnyRole('ADMIN', 'ACCOUNTANT')")
    public ResponseEntity<ApiResponse<ExpenseCategoryResponse>> createExpenseCategory(
            @Valid @RequestBody SaveExpenseCategoryRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        ExpenseCategoryResponse created = settingsService.createExpenseCategory(request, principal.getId(), principal.getRole().name());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thêm danh mục chi phí thành công", created));
    }

    @PutMapping("/expense-categories/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ExpenseCategoryResponse> updateExpenseCategory(
            @PathVariable UUID id,
            @Valid @RequestBody SaveExpenseCategoryRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật danh mục chi phí thành công",
                settingsService.updateExpenseCategory(id, request, principal.getId(), principal.getRole().name())
        );
    }

    @PatchMapping("/expense-categories/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<ExpenseCategoryResponse> toggleExpenseCategory(
            @PathVariable UUID id,
            @RequestBody ToggleActiveRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                "Cập nhật trạng thái danh mục chi phí thành công",
                settingsService.toggleExpenseCategory(id, request.active(), principal.getId(), principal.getRole().name())
        );
    }
}
