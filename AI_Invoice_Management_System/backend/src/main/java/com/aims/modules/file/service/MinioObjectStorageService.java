package com.aims.modules.file.service;

import com.aims.common.exception.BusinessException;
import io.minio.BucketExistsArgs;
import io.minio.GetPresignedObjectUrlArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.StatObjectArgs;
import io.minio.errors.ErrorResponseException;
import io.minio.http.Method;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.util.concurrent.TimeUnit;

@Service
public class MinioObjectStorageService implements ObjectStorageService {

    private static final Logger log = LoggerFactory.getLogger(MinioObjectStorageService.class);

    private final MinioClient minioClient;
    private final MinioProperties properties;

    public MinioObjectStorageService(MinioClient minioClient, MinioProperties properties) {
        this.minioClient = minioClient;
        this.properties = properties;
    }

    @Override
    public void uploadObject(String objectKey, InputStream inputStream, long sizeBytes, String contentType) {
        try {
            ensurePrivateBucketExists();
            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(properties.bucketName())
                            .object(objectKey)
                            .stream(inputStream, sizeBytes, -1)
                            .contentType(contentType)
                            .build()
            );
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("MinIO upload failed for key {}", objectKey, ex);
            throw new BusinessException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "STORAGE_UNAVAILABLE",
                    "Không thể lưu tệp lên hệ thống lưu trữ (MinIO). Vui lòng thử lại sau."
            );
        }
    }

    @Override
    public String generatePresignedGetUrl(String objectKey, int expiryMinutes) {
        try {
            // Verify object exists before signing URL
            minioClient.statObject(
                    StatObjectArgs.builder()
                            .bucket(properties.bucketName())
                            .object(objectKey)
                            .build()
            );

            return minioClient.getPresignedObjectUrl(
                    GetPresignedObjectUrlArgs.builder()
                            .method(Method.GET)
                            .bucket(properties.bucketName())
                            .object(objectKey)
                            .expiry(expiryMinutes, TimeUnit.MINUTES)
                            .build()
            );
        } catch (ErrorResponseException ex) {
            String code = ex.errorResponse() != null ? ex.errorResponse().code() : "";
            if ("NoSuchKey".equalsIgnoreCase(code) || "NoSuchBucket".equalsIgnoreCase(code) || "NotFound".equalsIgnoreCase(code)) {
                throw new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "STORAGE_OBJECT_NOT_FOUND",
                        "Tệp chứng từ không tồn tại trên hệ thống lưu trữ"
                );
            }
            log.error("MinIO presign error for key {}", objectKey, ex);
            throw new BusinessException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "STORAGE_UNAVAILABLE",
                    "Hệ thống lưu trữ tệp (MinIO) tạm thời gặp sự cố"
            );
        } catch (Exception ex) {
            log.error("MinIO presign failed for key {}", objectKey, ex);
            throw new BusinessException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "STORAGE_UNAVAILABLE",
                    "Hệ thống lưu trữ tệp (MinIO) tạm thời không khả dụng"
            );
        }
    }

    @Override
    public void deleteObjectQuietly(String objectKey) {
        try {
            minioClient.removeObject(
                    RemoveObjectArgs.builder()
                            .bucket(properties.bucketName())
                            .object(objectKey)
                            .build()
            );
        } catch (Exception ex) {
            log.warn("Failed to clean up orphaned MinIO object {}", objectKey, ex);
        }
    }

    private void ensurePrivateBucketExists() throws Exception {
        boolean exists = minioClient.bucketExists(
                BucketExistsArgs.builder().bucket(properties.bucketName()).build()
        );
        if (!exists) {
            // Private bucket by default (never set public policy)
            minioClient.makeBucket(MakeBucketArgs.builder().bucket(properties.bucketName()).build());
            log.info("Created private MinIO bucket '{}'", properties.bucketName());
        }
    }
}
