package com.aims.modules.invoice.event;

import java.util.UUID;

/**
 * Domain event published when an invoice draft is updated or AI-extracted data is applied,
 * allowing the Reconciliation engine to automatically re-evaluate alerts without circular dependencies.
 */
public record InvoiceDataChangedEvent(
        UUID invoiceId,
        UUID actorId,
        String actorRole
) {
}
