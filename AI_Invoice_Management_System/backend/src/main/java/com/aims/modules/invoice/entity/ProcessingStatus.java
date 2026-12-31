package com.aims.modules.invoice.entity;

public enum ProcessingStatus {
    UPLOADED,
    AI_PROCESSING,
    NEEDS_REVIEW,
    AI_FAILED,
    VERIFIED,
    VOIDED
}
