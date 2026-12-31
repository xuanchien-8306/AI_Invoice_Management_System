package com.aims.modules.invoice.repository;

import com.aims.modules.invoice.entity.InvoiceRevision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InvoiceRevisionRepository extends JpaRepository<InvoiceRevision, UUID> {

    List<InvoiceRevision> findByInvoiceIdOrderByRevisionNoDesc(UUID invoiceId);

    int countByInvoiceId(UUID invoiceId);
}
