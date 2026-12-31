package com.aims.modules.file.service;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage.minio")
public record MinioProperties(
        String endpoint,
        String accessKey,
        String secretKey,
        String bucketName,
        int presignedUrlExpiryMinutes
) {
    public int effectiveExpiryMinutes() {
        return presignedUrlExpiryMinutes > 0 ? presignedUrlExpiryMinutes : 5;
    }
}
