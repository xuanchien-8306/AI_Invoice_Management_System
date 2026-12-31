package com.aims.modules.ai.repository;

import com.aims.modules.ai.entity.AiExtractionJob;
import com.aims.modules.ai.entity.AiJobStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AiExtractionJobRepository extends JpaRepository<AiExtractionJob, UUID> {

    boolean existsByInvoiceIdAndStatusIn(UUID invoiceId, Collection<AiJobStatus> statuses);

    Optional<AiExtractionJob> findFirstByInvoiceIdOrderByCreatedAtDesc(UUID invoiceId);

    List<AiExtractionJob> findByInvoiceIdOrderByCreatedAtDesc(UUID invoiceId);

    int countByInvoiceId(UUID invoiceId);
}
