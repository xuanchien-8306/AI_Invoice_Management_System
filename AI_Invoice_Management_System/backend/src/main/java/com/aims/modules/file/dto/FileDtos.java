package com.aims.modules.file.dto;

import com.aims.modules.file.entity.InvoiceFile;

import java.time.Instant;
import java.util.UUID;

public final class FileDtos {

    private FileDtos() {
    }

    public record InvoiceFileResponse(
            UUID id,
            UUID invoiceId,
            String originalFilename,
            String mimeType,
            long fileSizeBytes,
            int pageCount,
            int pageOrder,
            String sha256Hash,
            boolean duplicateFileDetected,
            Instant createdAt
    ) {
        public static InvoiceFileResponse from(InvoiceFile file, boolean duplicate) {
            return new InvoiceFileResponse(
                    file.getId(),
                    file.getInvoiceId(),
                    file.getOriginalFilename(),
                    file.getMimeType(),
                    file.getFileSizeBytes(),
                    file.getPageCount(),
                    file.getPageOrder(),
                    file.getSha256Hash(),
                    duplicate,
                    file.getCreatedAt()
            );
        }
    }

    public record PresignedUrlResponse(
            UUID fileId,
            String originalFilename,
            String mimeType,
            long fileSizeBytes,
            String presignedUrl,
            int expiresInSeconds
    ) {
    }
}
