package com.aims.modules.file.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.file.dto.FileDtos.InvoiceFileResponse;
import com.aims.modules.file.dto.FileDtos.PresignedUrlResponse;
import com.aims.modules.file.entity.InvoiceFile;
import com.aims.modules.file.repository.InvoiceFileRepository;
import com.aims.modules.file.service.FileValidationUtil.ValidatedFile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.UUID;

@Service
public class FileService {

    private final InvoiceFileRepository fileRepository;
    private final ObjectStorageService storageService;
    private final MinioProperties minioProperties;
    private final AuditService auditService;

    public FileService(
            InvoiceFileRepository fileRepository,
            ObjectStorageService storageService,
            MinioProperties minioProperties,
            AuditService auditService
    ) {
        this.fileRepository = fileRepository;
        this.storageService = storageService;
        this.minioProperties = minioProperties;
        this.auditService = auditService;
    }

    @Transactional
    public InvoiceFileResponse uploadForInvoice(UUID invoiceId, MultipartFile file, UUID actorId, String actorRole) {
        ValidatedFile validated = FileValidationUtil.validate(file);
        String objectKey = "invoices/" + invoiceId + "/" + UUID.randomUUID() + "_" + validated.safeFilename();

        storageService.uploadObject(
                objectKey,
                new ByteArrayInputStream(validated.bytes()),
                validated.sizeBytes(),
                validated.detectedMimeType()
        );

        try {
            int nextOrder = fileRepository.countByInvoiceId(invoiceId) + 1;
            InvoiceFile entity = new InvoiceFile();
            entity.setInvoiceId(invoiceId);
            entity.setOriginalFilename(validated.safeFilename());
            entity.setObjectKey(objectKey);
            entity.setMimeType(validated.detectedMimeType());
            entity.setFileSizeBytes(validated.sizeBytes());
            entity.setPageCount(1);
            entity.setPageOrder(nextOrder);
            entity.setSha256Hash(validated.sha256Hex());
            entity.setUploadedBy(actorId);

            InvoiceFile saved = fileRepository.save(entity);
            boolean duplicate = fileRepository.existsBySha256HashAndInvoiceIdNot(validated.sha256Hex(), invoiceId);

            auditService.record(
                    "INVOICE_FILE",
                    saved.getId().toString(),
                    "UPLOAD_INVOICE_FILE",
                    false,
                    actorId,
                    actorRole,
                    null,
                    InvoiceFileResponse.from(saved, duplicate),
                    null
            );

            return InvoiceFileResponse.from(saved, duplicate);
        } catch (RuntimeException ex) {
            // Compensating cleanup so MinIO does not retain orphaned objects on DB error
            storageService.deleteObjectQuietly(objectKey);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<InvoiceFileResponse> listByInvoice(UUID invoiceId) {
        return fileRepository.findByInvoiceIdOrderByPageOrderAscCreatedAtAsc(invoiceId).stream()
                .map(f -> InvoiceFileResponse.from(
                        f,
                        fileRepository.existsBySha256HashAndInvoiceIdNot(f.getSha256Hash(), invoiceId)
                ))
                .toList();
    }

    @Transactional
    public PresignedUrlResponse generatePresignedUrl(UUID fileId, UUID actorId, String actorRole) {
        InvoiceFile file = fileRepository.findById(fileId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "FILE_NOT_FOUND", "Không tìm thấy tệp chứng từ"));

        int expiryMinutes = minioProperties.effectiveExpiryMinutes();
        String presignedUrl = storageService.generatePresignedGetUrl(file.getObjectKey(), expiryMinutes);

        auditService.record(
                "INVOICE_FILE",
                fileId.toString(),
                "ACCESS_PRESIGNED_URL",
                false,
                actorId,
                actorRole,
                null,
                file.getOriginalFilename(),
                null
        );

        return new PresignedUrlResponse(
                file.getId(),
                file.getOriginalFilename(),
                file.getMimeType(),
                file.getFileSizeBytes(),
                presignedUrl,
                expiryMinutes * 60
        );
    }
}
