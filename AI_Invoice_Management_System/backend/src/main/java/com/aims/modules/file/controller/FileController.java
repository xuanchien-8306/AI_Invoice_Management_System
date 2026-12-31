package com.aims.modules.file.controller;

import com.aims.common.response.ApiResponse;
import com.aims.common.security.UserPrincipal;
import com.aims.modules.file.dto.FileDtos.InvoiceFileResponse;
import com.aims.modules.file.dto.FileDtos.PresignedUrlResponse;
import com.aims.modules.file.service.FileService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class FileController {

    private final FileService fileService;

    public FileController(FileService fileService) {
        this.fileService = fileService;
    }

    @GetMapping("/invoices/{invoiceId}/files")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<List<InvoiceFileResponse>> listInvoiceFiles(@PathVariable UUID invoiceId) {
        return ApiResponse.ok(fileService.listByInvoice(invoiceId));
    }

    @GetMapping("/files/{fileId}/presigned-url")
    @PreAuthorize("hasAnyRole('ACCOUNTANT', 'MANAGER')")
    public ApiResponse<PresignedUrlResponse> getPresignedUrl(
            @PathVariable UUID fileId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ApiResponse.ok(
                fileService.generatePresignedUrl(fileId, principal.getId(), principal.getRole().name())
        );
    }
}
