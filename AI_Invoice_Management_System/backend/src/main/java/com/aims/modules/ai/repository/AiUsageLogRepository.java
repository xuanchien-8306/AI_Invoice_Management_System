package com.aims.modules.ai.repository;

import com.aims.modules.ai.entity.AiUsageLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.UUID;

public interface AiUsageLogRepository extends JpaRepository<AiUsageLog, UUID> {

    long countByCreatedAtGreaterThanEqual(Instant since);
}
