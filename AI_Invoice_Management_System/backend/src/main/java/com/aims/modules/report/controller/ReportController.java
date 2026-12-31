package com.aims.modules.report.controller;

import com.aims.common.exception.BusinessException;
import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.invoice.entity.ApprovalStatus;
import com.aims.modules.report.dto.ReportDtos.*;
import com.aims.modules.report.service.ReportExportService;
import com.aims.modules.report.service.ReportService;
import com.aims.modules.supplier.entity.SupplierStatus;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class ReportController {

    private static final MediaType XLSX_MEDIA_TYPE = MediaType.parseMediaType(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    private final ReportService reportService;
    private final ReportExportService exportService;

    public ReportController(ReportService reportService, ReportExportService exportService) {
        this.reportService = reportService;
        this.exportService = exportService;
    }

    @GetMapping("/dashboard/summary")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<DashboardSummaryResponse> getDashboardSummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        validateDateRange(fromDate, toDate);
        return ApiResponse.ok(reportService.getDashboardSummary(principal.getRole(), fromDate, toDate));
    }

    @GetMapping("/reports/ap-aging")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<ApAgingReportResponse> getApAgingReport(
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) String agingBucket,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOfDate
    ) {
        return ApiResponse.ok(reportService.getApAgingReport(supplierId, agingBucket, asOfDate));
    }

    @GetMapping("/reports/expenses")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<ExpenseReportResponse> getExpenseReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) UUID expenseCategoryId,
            @RequestParam(required = false) ApprovalStatus approvalStatus
    ) {
        validateDateRange(fromDate, toDate);
        return ApiResponse.ok(reportService.getExpenseReport(fromDate, toDate, supplierId, expenseCategoryId, approvalStatus));
    }

    @GetMapping("/reports/input-vat")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<InputVatReportResponse> getInputVatReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) String taxRateCode
    ) {
        validateDateRange(fromDate, toDate);
        return ApiResponse.ok(reportService.getInputVatReport(fromDate, toDate, supplierId, taxRateCode));
    }

    @GetMapping("/reports/suppliers")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<SupplierSummaryReportResponse> getSupplierSummaryReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) SupplierStatus status,
            @RequestParam(required = false) String query
    ) {
        validateDateRange(fromDate, toDate);
        return ApiResponse.ok(reportService.getSupplierSummaryReport(fromDate, toDate, status, query));
    }

    @GetMapping("/reports/export")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ResponseEntity<byte[]> exportReport(
            @RequestParam String type,
            @RequestParam(defaultValue = "CSV") String format,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) UUID supplierId,
            @RequestParam(required = false) UUID expenseCategoryId,
            @RequestParam(required = false) ApprovalStatus approvalStatus,
            @RequestParam(required = false) String agingBucket,
            @RequestParam(required = false) String taxRateCode,
            @RequestParam(required = false) SupplierStatus status,
            @RequestParam(required = false) String query
    ) {
        validateDateRange(fromDate, toDate);
        String normType = type.trim().toUpperCase(Locale.ROOT);
        String normFmt = format.trim().toUpperCase(Locale.ROOT);
        boolean isXlsx = "XLSX".equals(normFmt);
        if (!isXlsx && !"CSV".equals(normFmt)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_EXPORT_FORMAT", "Chỉ hỗ trợ định dạng CSV hoặc XLSX");
        }

        byte[] content;
        String baseName;
        switch (normType) {
            case "AP_AGING", "AGING" -> {
                ApAgingReportResponse r = reportService.getApAgingReport(supplierId, agingBucket, toDate);
                content = isXlsx ? exportService.exportApAgingXlsx(r) : exportService.exportApAgingCsv(r);
                baseName = "bao-cao-tuoi-no-ap-aging";
            }
            case "EXPENSE", "EXPENSES" -> {
                ExpenseReportResponse r = reportService.getExpenseReport(fromDate, toDate, supplierId, expenseCategoryId, approvalStatus);
                content = isXlsx ? exportService.exportExpenseXlsx(r) : exportService.exportExpenseCsv(r);
                baseName = "bao-cao-chi-phi";
            }
            case "INPUT_VAT", "VAT" -> {
                InputVatReportResponse r = reportService.getInputVatReport(fromDate, toDate, supplierId, taxRateCode);
                content = isXlsx ? exportService.exportInputVatXlsx(r) : exportService.exportInputVatCsv(r);
                baseName = "bang-ke-vat-dau-vao";
            }
            case "SUPPLIER", "SUPPLIERS" -> {
                SupplierSummaryReportResponse r = reportService.getSupplierSummaryReport(fromDate, toDate, status, query);
                content = isXlsx ? exportService.exportSupplierXlsx(r) : exportService.exportSupplierCsv(r);
                baseName = "bao-cao-tong-hop-nha-cung-cap";
            }
            default -> throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_REPORT_TYPE", "Loại báo cáo không hợp lệ: " + type);
        }

        String ext = isXlsx ? ".xlsx" : ".csv";
        MediaType mediaType = isXlsx ? XLSX_MEDIA_TYPE : MediaType.parseMediaType("text/csv; charset=UTF-8");

        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + baseName + ext + "\"")
                .body(content);
    }

    private void validateDateRange(LocalDate fromDate, LocalDate toDate) {
        if (fromDate != null && toDate != null && fromDate.isAfter(toDate)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE", "Từ ngày không được lớn hơn Đến ngày");
        }
    }
}
