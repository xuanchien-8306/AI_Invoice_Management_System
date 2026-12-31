package com.aims.modules.approval.repository;

import com.aims.modules.approval.entity.ApprovalStep;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ApprovalStepRepository extends JpaRepository<ApprovalStep, UUID> {

    List<ApprovalStep> findByInvoiceIdOrderBySubmissionRoundDescStepOrderAscCreatedAtAsc(UUID invoiceId);

    List<ApprovalStep> findByInvoiceIdAndSubmissionRoundOrderByStepOrderAscCreatedAtAsc(UUID invoiceId, int submissionRound);

    @Query("SELECT COALESCE(MAX(s.submissionRound), 0) FROM ApprovalStep s WHERE s.invoiceId = :invoiceId")
    int findMaxSubmissionRoundByInvoiceId(@Param("invoiceId") UUID invoiceId);
}
