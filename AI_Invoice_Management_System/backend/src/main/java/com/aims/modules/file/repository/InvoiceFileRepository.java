package com.aims.modules.file.repository;

import com.aims.modules.file.entity.InvoiceFile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface InvoiceFileRepository extends JpaRepository<InvoiceFile, UUID> {

    List<InvoiceFile> findByInvoiceIdOrderByPageOrderAscCreatedAtAsc(UUID invoiceId);

    boolean existsBySha256HashAndInvoiceIdNot(String sha256Hash, UUID invoiceId);

    List<InvoiceFile> findBySha256HashAndInvoiceIdNot(String sha256Hash, UUID invoiceId);

    int countByInvoiceId(UUID invoiceId);
}
