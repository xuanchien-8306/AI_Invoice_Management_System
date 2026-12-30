package com.aims.modules.audit.service;

import com.aims.modules.audit.entity.AuditLog;
import com.aims.modules.audit.repository.AuditLogRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;

    public AuditService(AuditLogRepository auditLogRepository, ObjectMapper objectMapper) {
        this.auditLogRepository = auditLogRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void record(
            String entityType,
            String entityId,
            String action,
            boolean highSensitivity,
            UUID actorId,
            String actorRole,
            Object beforeState,
            Object afterState,
            String reason
    ) {
        String prevHash = auditLogRepository.findTopByOrderByIdDesc()
                .map(AuditLog::getRecordHash)
                .orElse("GENESIS");

        String beforeJson = toJson(beforeState);
        String afterJson = toJson(afterState);
        Instant now = Instant.now();

        String payload = String.join("|",
                prevHash,
                entityType,
                entityId,
                action,
                actorId != null ? actorId.toString() : "SYSTEM",
                beforeJson != null ? beforeJson : "",
                afterJson != null ? afterJson : "",
                reason != null ? reason : "",
                now.toString()
        );

        AuditLog entry = new AuditLog();
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        entry.setAction(action);
        entry.setSensitivityLevel(highSensitivity ? "HIGH_SENSITIVITY" : "NORMAL");
        entry.setActorId(actorId);
        entry.setActorRole(actorRole);
        entry.setBeforeJson(beforeJson);
        entry.setAfterJson(afterJson);
        entry.setReason(reason);
        entry.setPrevHash(prevHash);
        entry.setRecordHash(sha256(payload));
        entry.setCreatedAt(now);

        auditLogRepository.save(entry);
    }

    private String toJson(Object value) {
        if (value == null) return null;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
