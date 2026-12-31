package com.aims.modules.file.service;

import java.io.InputStream;

public interface ObjectStorageService {

    void uploadObject(String objectKey, InputStream inputStream, long sizeBytes, String contentType);

    String generatePresignedGetUrl(String objectKey, int expiryMinutes);

    void deleteObjectQuietly(String objectKey);
}
