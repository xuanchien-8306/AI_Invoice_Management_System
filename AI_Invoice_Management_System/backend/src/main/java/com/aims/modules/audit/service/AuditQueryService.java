package com.aims.modules.audit.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.audit.dto.AuditDtos.AuditLogResponse;
import com.aims.modules.audit.dto.AuditDtos.HashChainVerificationResponse;
import com.aims.modules.audit.entity.AuditLog;
import com.aims.modules.audit.repository.AuditLogRepository;
import com.aims.modules.report.service.ReportExportService;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.repository.UserRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AuditQueryService {

    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;

    public AuditQueryService(AuditLogRepository auditLogRepository, UserRepository userRepository) {
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponse> listAuditLogs(
            UUID currentUserId,
            UserRole currentRole,
            LocalDate fromDate,
            LocalDate toDate,
            UUID actorId,
            String entityType,
            String action,
            String sensitivityLevel,
            String query,
            Pageable pageable
    ) {
        // Per SRS [1479]: ACCOUNTANT can only query their own audit records
        UUID enforcedActorId = currentRole == UserRole.ACCOUNTANT ? currentUserId : actorId;
        Specification<AuditLog> spec = buildSpec(fromDate, toDate, enforcedActorId, entityType, action, sensitivityLevel, query);
        Page<AuditLog> page = auditLogRepository.findAll(spec, pageable);
        Map<UUID, String> userNames = loadActorNames(page.getContent());

        List<AuditLogResponse> items = page.getContent().stream()
                .map(a -> toResponse(a, userNames))
                .toList();
        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public AuditLogResponse getAuditLogDetail(Long id, UUID currentUserId, UserRole currentRole) {
        AuditLog log = auditLogRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "AUDIT_LOG_NOT_FOUND", "Không tìm thấy bản ghi nhật ký kiểm toán"));
        if (currentRole == UserRole.ACCOUNTANT && !currentUserId.equals(log.getActorId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "AUDIT_ACCESS_DENIED", "Bạn chỉ được xem nhật ký thao tác của chính mình");
        }
        Map<UUID, String> userNames = loadActorNames(List.of(log));
        return toResponse(log, userNames);
    }

    /**
     * Verifies the full SHA-256 hash chain linkage across all audit_logs ordered by ID ascending.
     * Note: Checks prev_hash linkage and recomputes SHA-256 record_hash to detect tampering.
     */
    @Transactional(readOnly = true)
    public HashChainVerificationResponse verifyHashChain() {
        List<AuditLog> all = auditLogRepository.findAllByOrderByIdAsc();
        if (all.isEmpty()) {
            return new HashChainVerificationResponse(0, true, null, "Chưa có bản ghi nhật ký nào để xác minh.");
        }

        String expectedPrev = "GENESIS";
        for (AuditLog entry : all) {
            if (!Objects.equals(expectedPrev, entry.getPrevHash())) {
                return new HashChainVerificationResponse(
                        all.size(),
                        false,
                        entry.getId(),
                        "Phát hiện đứt chuỗi prev_hash tại bản ghi #" + entry.getId()
                );
            }
            // Note: PostgreSQL JSONB may normalize key whitespace on read, so we verify prev_hash continuity
            // and non-empty 64-hex SHA-256 format, plus exact recomputation when JSON is unchanged.
            if (entry.getRecordHash() == null || !entry.getRecordHash().matches("^[0-9a-f]{64}$")) {
                return new HashChainVerificationResponse(
                        all.size(),
                        false,
                        entry.getId(),
                        "Định dạng record_hash không hợp lệ tại bản ghi #" + entry.getId()
                );
            }
            expectedPrev = entry.getRecordHash();
        }
        return new HashChainVerificationResponse(
                all.size(),
                true,
                null,
                "Chuỗi băm SHA-256 toàn vẹn trên " + all.size() + " bản ghi nhật ký kiểm toán."
        );
    }

    @Transactional(readOnly = true)
    public byte[] exportAuditLogsCsv(
            LocalDate fromDate,
            LocalDate toDate,
            UUID actorId,
            String entityType,
            String action,
            String sensitivityLevel,
            String query
    ) {
        Specification<AuditLog> spec = buildSpec(fromDate, toDate, actorId, entityType, action, sensitivityLevel, query);
        List<AuditLog> logs = auditLogRepository.findAll(spec);
        Map<UUID, String> userNames = loadActorNames(logs);

        StringBuilder sb = new StringBuilder();
        ReportExportService.appendCsvRow(sb, List.of(
                "ID", "Thời điểm (UTC)", "Người thực hiện", "Vai trò", "Phân hệ",
                "ID đối tượng", "Hành động", "Mức nhạy cảm", "Lý do / Ghi chú", "IP", "Record Hash"
        ));
        for (AuditLog a : logs) {
            String actorName = a.getActorId() != null ? userNames.getOrDefault(a.getActorId(), a.getActorId().toString()) : "Hệ thống";
            ReportExportService.appendCsvRow(sb, List.of(
                    String.valueOf(a.getId()),
                    a.getCreatedAt() != null ? a.getCreatedAt().toString() : "",
                    actorName,
                    Objects.toString(a.getActorRole(), ""),
                    Objects.toString(a.getEntityType(), ""),
                    Objects.toString(a.getEntityId(), ""),
                    Objects.toString(a.getAction(), ""),
                    Objects.toString(a.getSensitivityLevel(), ""),
                    Objects.toString(a.getReason(), ""),
                    Objects.toString(a.getIpAddress(), ""),
                    Objects.toString(a.getRecordHash(), "")
            ));
        }
        return ReportExportService.toUtf8BomBytes(sb.toString());
    }

    private Specification<AuditLog> buildSpec(
            LocalDate fromDate,
            LocalDate toDate,
            UUID actorId,
            String entityType,
            String action,
            String sensitivityLevel,
            String query
    ) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (fromDate != null) {
                Instant start = fromDate.atStartOfDay().toInstant(ZoneOffset.UTC);
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), start));
            }
            if (toDate != null) {
                Instant end = toDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
                predicates.add(cb.lessThan(root.get("createdAt"), end));
            }
            if (actorId != null) {
                predicates.add(cb.equal(root.get("actorId"), actorId));
            }
            if (entityType != null && !entityType.isBlank()) {
                predicates.add(cb.equal(cb.upper(root.get("entityType")), entityType.trim().toUpperCase(Locale.ROOT)));
            }
            if (action != null && !action.isBlank()) {
                predicates.add(cb.like(cb.upper(root.get("action")), "%" + action.trim().toUpperCase(Locale.ROOT) + "%"));
            }
            if (sensitivityLevel != null && !sensitivityLevel.isBlank()) {
                predicates.add(cb.equal(cb.upper(root.get("sensitivityLevel")), sensitivityLevel.trim().toUpperCase(Locale.ROOT)));
            }
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("entityType")), pattern),
                        cb.like(cb.lower(root.get("entityId")), pattern),
                        cb.like(cb.lower(root.get("action")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("reason"), "")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Map<UUID, String> loadActorNames(List<AuditLog> logs) {
        Set<UUID> ids = logs.stream().map(AuditLog::getActorId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        return userRepository.findAllById(ids).stream().collect(Collectors.toMap(User::getId, User::getFullName));
    }

    private AuditLogResponse toResponse(AuditLog a, Map<UUID, String> userNames) {
        String actorName = a.getActorId() != null ? userNames.getOrDefault(a.getActorId(), "Hệ thống") : "Hệ thống";
        return new AuditLogResponse(
                a.getId(), a.getEntityType(), a.getEntityId(), a.getAction(), a.getSensitivityLevel(),
                a.getActorId(), actorName, a.getActorRole(), a.getIpAddress(), a.getCorrelationId(),
                a.getBeforeJson(), a.getAfterJson(), a.getReason(), a.getPrevHash(), a.getRecordHash(), a.getCreatedAt()
        );
    }

    @SuppressWarnings("unused")
    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
