package com.aims.modules.ai.repository;

import com.aims.modules.ai.entity.AiFieldEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiFieldEvaluationRepository extends JpaRepository<AiFieldEvaluation, UUID> {

    List<AiFieldEvaluation> findByExtractionResultIdOrderByEvaluatedAtDesc(UUID extractionResultId);

    List<AiFieldEvaluation> findByInvoiceIdOrderByEvaluatedAtDesc(UUID invoiceId);
}
