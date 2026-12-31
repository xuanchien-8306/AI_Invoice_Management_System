package com.aims.modules.audit.dto;

import java.time.Instant;
import java.util.UUID;

public final class AuditDtos {

    private AuditDtos() {
    }

    public record AuditLogResponse(
            Long id,
            String entityType,
            String entityId,
            String action,
            String sensitivityLevel,
            UUID actorId,
            String actorName,
            String actorRole,
            String ipAddress,
            String correlationId,
            String beforeJson,
            String afterJson,
            String reason,
            String prevHash,
            String recordHash,
            Instant createdAt
    ) {
    }

    public record HashChainVerificationResponse(
            long totalChecked,
            boolean valid,
            Long brokenAtId,
            String message
    ) {
    }
}
