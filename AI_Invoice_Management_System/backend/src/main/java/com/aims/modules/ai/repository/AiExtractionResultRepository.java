package com.aims.modules.ai.repository;

import com.aims.modules.ai.entity.AiExtractionResult;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiExtractionResultRepository extends JpaRepository<AiExtractionResult, UUID> {

    Optional<AiExtractionResult> findFirstByInvoiceIdOrderByAttemptNoDesc(UUID invoiceId);

    Optional<AiExtractionResult> findByJobId(UUID jobId);

    List<AiExtractionResult> findByInvoiceIdOrderByAttemptNoDesc(UUID invoiceId);

    int countByInvoiceId(UUID invoiceId);
}
