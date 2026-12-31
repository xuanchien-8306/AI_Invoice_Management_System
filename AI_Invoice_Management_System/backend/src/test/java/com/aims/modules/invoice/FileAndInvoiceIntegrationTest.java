package com.aims.modules.invoice;

import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.file.service.ObjectStorageService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.VoidInvoiceRequest;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FileAndInvoiceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private JdbcTemplate jdbcTemplate;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private SupplierRepository supplierRepository;
    @Autowired
    private ExpenseCategoryRepository categoryRepository;
    @Autowired
    private TaxRateRepository taxRateRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private ObjectStorageService storageService;

    private String adminToken;
    private String accountantToken;
    private String managerToken;
    private Supplier activeSupplier;
    private ExpenseCategory category;

    @BeforeEach
    void setUp() throws Exception {
        jdbcTemplate.execute("DELETE FROM notifications");
        jdbcTemplate.execute("DELETE FROM payments");
        jdbcTemplate.execute("DELETE FROM approval_steps");
        jdbcTemplate.execute("DELETE FROM reconciliation_alerts");
        jdbcTemplate.execute("DELETE FROM ai_field_evaluations");
        jdbcTemplate.execute("DELETE FROM ai_usage_logs");
        jdbcTemplate.execute("DELETE FROM ai_extraction_results");
        jdbcTemplate.execute("DELETE FROM ai_extraction_jobs");
        jdbcTemplate.execute("DELETE FROM invoice_files");
        jdbcTemplate.execute("DELETE FROM invoice_revisions");
        jdbcTemplate.execute("DELETE FROM invoice_tax_summaries");
        jdbcTemplate.execute("DELETE FROM invoice_items");
        jdbcTemplate.execute("DELETE FROM invoices");
        jdbcTemplate.execute("DELETE FROM supplier_bank_accounts");
        jdbcTemplate.execute("DELETE FROM suppliers");
        jdbcTemplate.execute("DELETE FROM audit_logs");
        jdbcTemplate.execute("DELETE FROM refresh_tokens");
        jdbcTemplate.execute("UPDATE company_profile SET tax_code = '0000000000', updated_by = NULL");
        jdbcTemplate.execute("UPDATE system_configurations SET updated_by = NULL");
        userRepository.deleteAll();

        ensureTaxRate("VAT_8", "Thuế GTGT 8%", new BigDecimal("8.00"), true);
        ensureTaxRate("VAT_10", "Thuế GTGT 10%", new BigDecimal("10.00"), true);

        category = categoryRepository.findAll().stream().findFirst().orElseGet(() -> {
            ExpenseCategory c = new ExpenseCategory();
            c.setCode("CP-TEST");
            c.setName("Chi phí kiểm thử");
            c.setActive(true);
            return categoryRepository.save(c);
        });

        User acc = createUser("acc@inv.local", "Acc@123456", "Accountant Inv", UserRole.ACCOUNTANT);
        createUser("mgr@inv.local", "Mgr@123456", "Manager Inv", UserRole.MANAGER);
        createUser("adm@inv.local", "Adm@123456", "Admin Inv", UserRole.ADMIN);

        activeSupplier = new Supplier();
        activeSupplier.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        activeSupplier.setTaxCode("0107777777");
        activeSupplier.setNormalizedTaxCode("0107777777");
        activeSupplier.setName("[Demo] NCC Hóa đơn Kiểm thử");
        activeSupplier.setStatus(SupplierStatus.ACTIVE);
        activeSupplier.setCreatedBy(acc.getId());
        activeSupplier = supplierRepository.save(activeSupplier);

        adminToken = login("adm@inv.local", "Adm@123456");
        accountantToken = login("acc@inv.local", "Acc@123456");
        managerToken = login("mgr@inv.local", "Mgr@123456");

        when(storageService.generatePresignedGetUrl(anyString(), anyInt()))
                .thenReturn("http://localhost:9000/aims-invoices-private/signed-mock?X-Amz-Expires=300");
    }

    @Test
    void uploadUpdateVerifyVoidAndRbac_fullLifecycle() throws Exception {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile pdfFile = new MockMultipartFile("file", "hoa_don_mau.pdf", "application/pdf", pdfBytes);

        // ADMIN cannot upload invoice (403)
        mockMvc.perform(multipart("/api/v1/invoices/upload")
                        .file(pdfFile)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // ACCOUNTANT uploads invoice -> 201
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/invoices/upload")
                        .file(pdfFile)
                        .param("invoiceType", "STANDARD")
                        .param("supplierId", activeSupplier.getId().toString())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.processingStatus").value("UPLOADED"))
                .andExpect(jsonPath("$.data.approvalStatus").value("NOT_SUBMITTED"))
                .andExpect(jsonPath("$.data.paymentStatus").value("UNPAID"))
                .andExpect(jsonPath("$.data.files.length()").value(1))
                .andReturn();

        JsonNode invData = objectMapper.readTree(uploadRes.getResponse().getContentAsString()).get("data");
        UUID invoiceId = UUID.fromString(invData.get("id").asText());
        UUID fileId = UUID.fromString(invData.get("files").get(0).get("id").asText());
        long version = invData.get("version").asLong();

        // Presigned URL: ADMIN forbidden (403), MANAGER & ACCOUNTANT allowed (200, 300s)
        mockMvc.perform(get("/api/v1/files/" + fileId + "/presigned-url")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/files/" + fileId + "/presigned-url")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.expiresInSeconds").value(300))
                .andExpect(jsonPath("$.data.presignedUrl").isNotEmpty());

        // Update invoice with multi-VAT line items (8% + 10%)
        SaveInvoiceRequest updateReq = new SaveInvoiceRequest(
                activeSupplier.getId(),
                category.getId(),
                InvoiceType.STANDARD,
                null,
                "1C26TAA",
                "0000123",
                null, null,
                LocalDate.now().minusDays(2),
                LocalDate.now().plusDays(28),
                activeSupplier.getName(),
                activeSupplier.getTaxCode(),
                null, null,
                "Doanh nghiệp mẫu AIMS",
                "0000000000",
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                null,
                "Hóa đơn kiểm thử đa thuế suất",
                version,
                List.of(
                        new InvoiceItemRequest("Vận chuyển", "Chuyến", new BigDecimal("2"), new BigDecimal("5000000"), BigDecimal.ZERO, null, "VAT_8"),
                        new InvoiceItemRequest("Dịch vụ CNTT", "Gói", new BigDecimal("1"), new BigDecimal("10000000"), BigDecimal.ZERO, null, "VAT_10")
                )
        );

        MvcResult updatedRes = mockMvc.perform(put("/api/v1/invoices/" + invoiceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.subtotal").value(20000000.0))
                .andExpect(jsonPath("$.data.vatAmount").value(1800000.0))
                .andExpect(jsonPath("$.data.totalAmount").value(21800000.0))
                .andExpect(jsonPath("$.data.taxSummaries.length()").value(2))
                .andReturn();

        // Optimistic lock mismatch using stale version -> 409
        long newVersion = objectMapper.readTree(updatedRes.getResponse().getContentAsString()).get("data").get("version").asLong();
        if (newVersion != version) {
            mockMvc.perform(put("/api/v1/invoices/" + invoiceId)
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(updateReq)))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.errorCode").value("CONCURRENT_MODIFICATION"));
        }

        // Verify invoice -> VERIFIED (and approvalStatus MUST stay NOT_SUBMITTED!)
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.processingStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.data.approvalStatus").value("NOT_SUBMITTED"))
                .andExpect(jsonPath("$.data.revisionCount").value(1));

        // Duplicate invoice number rejected with 409
        SaveInvoiceRequest dupReq = new SaveInvoiceRequest(
                activeSupplier.getId(), category.getId(), InvoiceType.STANDARD, null,
                "1C26TAA", "0000123", null, null,
                LocalDate.now().minusDays(1), LocalDate.now().plusDays(10),
                activeSupplier.getName(), activeSupplier.getTaxCode(), null, null,
                null, null, BigDecimal.ZERO, BigDecimal.ZERO, null, null, null,
                List.of(new InvoiceItemRequest("Test", "Cái", BigDecimal.ONE, new BigDecimal("100000"), BigDecimal.ZERO, null, "VAT_10"))
        );
        mockMvc.perform(post("/api/v1/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dupReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("DUPLICATE_INVOICE"));

        // Search & filter by 3 status axes
        mockMvc.perform(get("/api/v1/invoices?q=0000123&processingStatus=VERIFIED&approvalStatus=NOT_SUBMITTED&paymentStatus=UNPAID")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        // Void invoice -> VOIDED + revision v2
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/void")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VoidInvoiceRequest("Nhập nhầm hóa đơn mẫu cần hủy để tải lại"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.processingStatus").value("VOIDED"))
                .andExpect(jsonPath("$.data.revisionCount").value(2));

        // Revisions endpoint returns 2 snapshots
        MvcResult revRes = mockMvc.perform(get("/api/v1/invoices/" + invoiceId + "/revisions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andReturn();
        assertThat(revRes.getResponse().getContentAsString()).contains("VERIFIED").contains("VOIDED");
    }

    private void ensureTaxRate(String code, String label, BigDecimal pct, boolean taxable) {
        if (!taxRateRepository.existsById(code)) {
            TaxRate tr = new TaxRate();
            tr.setCode(code);
            tr.setLabel(label);
            tr.setRatePercent(pct);
            tr.setTaxable(taxable);
            tr.setActive(true);
            taxRateRepository.save(tr);
        }
    }

    private User createUser(String email, String rawPwd, String name, UserRole role) {
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPwd));
        u.setFullName(name);
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        return userRepository.save(u);
    }

    private String login(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("data").get("accessToken").asText();
    }
}
