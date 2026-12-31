package com.aims.modules.ai.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_field_evaluations")
public class AiFieldEvaluation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "invoice_id", nullable = false)
    private UUID invoiceId;

    @Column(name = "extraction_result_id", nullable = false)
    private UUID extractionResultId;

    @Column(name = "field_name", nullable = false, length = 60)
    private String fieldName;

    @Column(name = "ai_value", columnDefinition = "TEXT")
    private String aiValue;

    @Column(name = "confirmed_value", columnDefinition = "TEXT")
    private String confirmedValue;

    @Column(name = "is_exact_match", nullable = false)
    private boolean exactMatch;

    @Column(name = "ai_confidence", precision = 4, scale = 3)
    private BigDecimal aiConfidence;

    @Column(name = "evaluated_at", nullable = false, updatable = false)
    private Instant evaluatedAt;

    @PrePersist
    void onCreate() {
        this.evaluatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getInvoiceId() {
        return invoiceId;
    }

    public void setInvoiceId(UUID invoiceId) {
        this.invoiceId = invoiceId;
    }

    public UUID getExtractionResultId() {
        return extractionResultId;
    }

    public void setExtractionResultId(UUID extractionResultId) {
        this.extractionResultId = extractionResultId;
    }

    public String getFieldName() {
        return fieldName;
    }

    public void setFieldName(String fieldName) {
        this.fieldName = fieldName;
    }

    public String getAiValue() {
        return aiValue;
    }

    public void setAiValue(String aiValue) {
        this.aiValue = aiValue;
    }

    public String getConfirmedValue() {
        return confirmedValue;
    }

    public void setConfirmedValue(String confirmedValue) {
        this.confirmedValue = confirmedValue;
    }

    public boolean isExactMatch() {
        return exactMatch;
    }

    public void setExactMatch(boolean exactMatch) {
        this.exactMatch = exactMatch;
    }

    public BigDecimal getAiConfidence() {
        return aiConfidence;
    }

    public void setAiConfidence(BigDecimal aiConfidence) {
        this.aiConfidence = aiConfidence;
    }

    public Instant getEvaluatedAt() {
        return evaluatedAt;
    }
}
