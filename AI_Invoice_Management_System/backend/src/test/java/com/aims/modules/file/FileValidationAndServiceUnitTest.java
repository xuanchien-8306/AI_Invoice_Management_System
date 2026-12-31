package com.aims.modules.file;

import com.aims.common.exception.BusinessException;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.file.entity.InvoiceFile;
import com.aims.modules.file.repository.InvoiceFileRepository;
import com.aims.modules.file.service.FileService;
import com.aims.modules.file.service.FileValidationUtil;
import com.aims.modules.file.service.MinioProperties;
import com.aims.modules.file.service.ObjectStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FileValidationAndServiceUnitTest {

    @Mock
    private InvoiceFileRepository fileRepository;
    @Mock
    private ObjectStorageService storageService;
    @Mock
    private AuditService auditService;

    private FileService fileService;

    @BeforeEach
    void setUp() {
        MinioProperties props = new MinioProperties("http://localhost:9000", "u", "p", "aims-invoices-private", 5);
        fileService = new FileService(fileRepository, storageService, props, auditService);
    }

    @Test
    void validate_spoofedPdfContent_shouldFailMagicBytesCheck() {
        MockMultipartFile fakePdf = new MockMultipartFile(
                "file", "fake.pdf", "application/pdf", "not a real pdf".getBytes(StandardCharsets.UTF_8)
        );

        assertThatThrownBy(() -> FileValidationUtil.validate(fakePdf))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode()).isEqualTo("INVALID_FILE_CONTENT"));
    }

    @Test
    void validate_unsupportedExtension_shouldFail() {
        MockMultipartFile script = new MockMultipartFile(
                "file", "malware.exe", "application/octet-stream", new byte[]{0x4D, 0x5A, 0x00}
        );

        assertThatThrownBy(() -> FileValidationUtil.validate(script))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode()).isEqualTo("UNSUPPORTED_FILE_TYPE"));
    }

    @Test
    void sanitizeFilename_shouldPreventPathTraversal() {
        String safe = FileValidationUtil.sanitizeFilename("../../secret/../../hoa don 01.pdf");
        assertThat(safe).doesNotContain("..").doesNotContain("/").doesNotContain("\\");
        assertThat(safe).isEqualTo("hoa_don_01.pdf");
    }

    @Test
    void uploadForInvoice_whenDbFails_shouldCompensateAndDeleteMinioObject() {
        byte[] pdfBytes = "%PDF-1.4\n%sample\n".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile pdf = new MockMultipartFile("file", "inv.pdf", "application/pdf", pdfBytes);
        when(fileRepository.save(any(InvoiceFile.class))).thenThrow(new RuntimeException("DB error"));

        assertThatThrownBy(() -> fileService.uploadForInvoice(UUID.randomUUID(), pdf, UUID.randomUUID(), "ACCOUNTANT"))
                .isInstanceOf(RuntimeException.class);

        verify(storageService).deleteObjectQuietly(anyString());
    }

    @Test
    void uploadForInvoice_whenMinioUnavailable_shouldReturn503() {
        byte[] pdfBytes = "%PDF-1.4\n%sample\n".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile pdf = new MockMultipartFile("file", "inv.pdf", "application/pdf", pdfBytes);
        doThrow(new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, "STORAGE_UNAVAILABLE", "MinIO down"))
                .when(storageService).uploadObject(anyString(), any(), anyLong(), anyString());

        assertThatThrownBy(() -> fileService.uploadForInvoice(UUID.randomUUID(), pdf, UUID.randomUUID(), "ACCOUNTANT"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void generatePresignedUrl_fileNotFound_shouldReturn404() {
        UUID fileId = UUID.randomUUID();
        when(fileRepository.findById(fileId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> fileService.generatePresignedUrl(fileId, UUID.randomUUID(), "ACCOUNTANT"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
