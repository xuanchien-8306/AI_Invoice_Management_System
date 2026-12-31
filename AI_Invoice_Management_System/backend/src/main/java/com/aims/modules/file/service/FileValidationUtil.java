package com.aims.modules.file.service;

import com.aims.common.exception.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;

public final class FileValidationUtil {

    // SRS FR-INV-01: PDF, JPG, PNG; max 20MB
    public static final long MAX_FILE_SIZE_BYTES = 20L * 1024L * 1024L;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of("pdf", "jpg", "jpeg", "png");

    private FileValidationUtil() {
    }

    public record ValidatedFile(
            String safeFilename,
            String detectedMimeType,
            long sizeBytes,
            String sha256Hex,
            byte[] bytes
    ) {
    }

    public static ValidatedFile validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "FILE_EMPTY", "Vui lòng chọn tệp hóa đơn hợp lệ");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "FILE_TOO_LARGE",
                    "Dung lượng tệp vượt quá giới hạn 20MB theo quy định"
            );
        }

        String safeFilename = sanitizeFilename(file.getOriginalFilename());
        String ext = extractExtension(safeFilename);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_FILE_TYPE",
                    "Chỉ hỗ trợ định dạng tệp PDF, JPG hoặc PNG"
            );
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "FILE_READ_ERROR", "Không thể đọc nội dung tệp tải lên");
        }

        String detectedMime = detectMimeByMagicBytes(bytes);
        if (detectedMime == null || !extensionMatchesMime(ext, detectedMime)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_FILE_CONTENT",
                    "Nội dung tệp không khớp định dạng PDF, JPG hoặc PNG hợp lệ (kiểm tra Magic Bytes thất bại)"
            );
        }

        return new ValidatedFile(safeFilename, detectedMime, bytes.length, sha256Hex(bytes), bytes);
    }

    public static String sanitizeFilename(String rawName) {
        if (rawName == null || rawName.isBlank()) {
            return "invoice.pdf";
        }
        // Remove any directory traversal components
        String baseName = rawName.replace("\\", "/");
        int lastSlash = baseName.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseName = baseName.substring(lastSlash + 1);
        }
        baseName = baseName.replace("..", "")
                .replaceAll("[\\p{Cntrl}\"'<>|:*?]", "_")
                .replaceAll("\\s+", "_")
                .trim();
        if (baseName.isBlank() || baseName.equals(".")) {
            return "invoice.pdf";
        }
        if (baseName.length() > 180) {
            String ext = extractExtension(baseName);
            baseName = baseName.substring(0, 170) + (ext.isEmpty() ? "" : "." + ext);
        }
        return baseName;
    }

    private static String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static String detectMimeByMagicBytes(byte[] bytes) {
        if (bytes.length >= 5
                && bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46 && bytes[4] == 0x2D) {
            return "application/pdf";
        }
        if (bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
                && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A) {
            return "image/png";
        }
        return null;
    }

    private static boolean extensionMatchesMime(String ext, String mime) {
        return switch (mime) {
            case "application/pdf" -> "pdf".equals(ext);
            case "image/jpeg" -> "jpg".equals(ext) || "jpeg".equals(ext);
            case "image/png" -> "png".equals(ext);
            default -> false;
        };
    }

    private static String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(bytes));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
