package com.aims.modules.ai.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_extraction_results")
public class AiExtractionResult {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "invoice_id", nullable = false)
    private UUID invoiceId;

    @Column(name = "job_id", nullable = false, unique = true)
    private UUID jobId;

    @Column(name = "attempt_no", nullable = false)
    private int attemptNo;

    @Column(name = "provider", nullable = false, length = 40)
    private String provider;

    @Column(name = "model_name", length = 80)
    private String modelName;

    @Column(name = "prompt_version", length = 30)
    private String promptVersion;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "raw_json", nullable = false, columnDefinition = "jsonb")
    private String rawJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "normalized_json", nullable = false, columnDefinition = "jsonb")
    private String normalizedJson;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "confidence_map", nullable = false, columnDefinition = "jsonb")
    private String confidenceMap;

    @Column(name = "avg_confidence", precision = 4, scale = 3)
    private BigDecimal avgConfidence;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "image_quality_warnings", columnDefinition = "jsonb")
    private String imageQualityWarnings;

    @Column(name = "processing_ms")
    private Integer processingMs;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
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

    public UUID getJobId() {
        return jobId;
    }

    public void setJobId(UUID jobId) {
        this.jobId = jobId;
    }

    public int getAttemptNo() {
        return attemptNo;
    }

    public void setAttemptNo(int attemptNo) {
        this.attemptNo = attemptNo;
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public String getModelName() {
        return modelName;
    }

    public void setModelName(String modelName) {
        this.modelName = modelName;
    }

    public String getPromptVersion() {
        return promptVersion;
    }

    public void setPromptVersion(String promptVersion) {
        this.promptVersion = promptVersion;
    }

    public String getRawJson() {
        return rawJson;
    }

    public void setRawJson(String rawJson) {
        this.rawJson = rawJson;
    }

    public String getNormalizedJson() {
        return normalizedJson;
    }

    public void setNormalizedJson(String normalizedJson) {
        this.normalizedJson = normalizedJson;
    }

    public String getConfidenceMap() {
        return confidenceMap;
    }

    public void setConfidenceMap(String confidenceMap) {
        this.confidenceMap = confidenceMap;
    }

    public BigDecimal getAvgConfidence() {
        return avgConfidence;
    }

    public void setAvgConfidence(BigDecimal avgConfidence) {
        this.avgConfidence = avgConfidence;
    }

    public String getImageQualityWarnings() {
        return imageQualityWarnings;
    }

    public void setImageQualityWarnings(String imageQualityWarnings) {
        this.imageQualityWarnings = imageQualityWarnings;
    }

    public Integer getProcessingMs() {
        return processingMs;
    }

    public void setProcessingMs(Integer processingMs) {
        this.processingMs = processingMs;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
