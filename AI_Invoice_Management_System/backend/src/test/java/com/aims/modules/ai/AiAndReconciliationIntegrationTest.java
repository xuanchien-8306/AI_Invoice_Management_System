package com.aims.modules.ai;

import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.ai.dto.AiExtractionDtos.ApplyExtractionRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.EvaluateFieldItem;
import com.aims.modules.ai.dto.AiExtractionDtos.EvaluateFieldsRequest;
import com.aims.modules.ai.dto.AiExtractionDtos.TriggerExtractionRequest;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.file.service.ObjectStorageService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import com.aims.modules.invoice.reconciliation.dto.ReconciliationDtos.HandleAlertRequest;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AiAndReconciliationIntegrationTest {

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
    private CompanyProfileRepository companyProfileRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private ObjectStorageService storageService;

    private String adminToken;
    private String accountantToken;
    private String managerToken;
    private Supplier supplier;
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
        jdbcTemplate.execute("UPDATE company_profile SET updated_by = NULL");
        jdbcTemplate.execute("UPDATE system_configurations SET updated_by = NULL");
        userRepository.deleteAll();

        CompanyProfile company = companyProfileRepository.findById((short) 1).orElseGet(CompanyProfile::new);
        company.setLegalName("Công ty CP Mẫu AIMS");
        company.setTaxCode("0109988776");
        company.setAddress("Hà Nội");
        companyProfileRepository.save(company);

        ensureTaxRate("VAT_5", "Thuế GTGT 5%", new BigDecimal("5.00"), true);
        ensureTaxRate("VAT_8", "Thuế GTGT 8%", new BigDecimal("8.00"), true);
        ensureTaxRate("VAT_10", "Thuế GTGT 10%", new BigDecimal("10.00"), true);
        ensureTaxRate("KCT", "Không chịu thuế", BigDecimal.ZERO, false);

        category = categoryRepository.findAll().stream().findFirst().orElseGet(() -> {
            ExpenseCategory c = new ExpenseCategory();
            c.setCode("CP-AI");
            c.setName("Chi phí kiểm thử AI");
            c.setActive(true);
            return categoryRepository.save(c);
        });

        User acc = createUser("acc@ai.local", "Acc@123456", "Accountant AI", UserRole.ACCOUNTANT);
        createUser("mgr@ai.local", "Mgr@123456", "Manager AI", UserRole.MANAGER);
        createUser("adm@ai.local", "Adm@123456", "Admin AI", UserRole.ADMIN);

        supplier = new Supplier();
        supplier.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        supplier.setTaxCode("0108456789");
        supplier.setNormalizedTaxCode("0108456789");
        supplier.setName("Công ty TNHH Thiết bị Văn phòng Minh Anh Demo");
        supplier.setStatus(SupplierStatus.ACTIVE);
        supplier.setCreatedBy(acc.getId());
        supplier = supplierRepository.save(supplier);

        accountantToken = login("acc@ai.local", "Acc@123456");
        managerToken = login("mgr@ai.local", "Mgr@123456");
        adminToken = login("adm@ai.local", "Adm@123456");
    }

    @Test
    void endToEndAiExtractionReviewApplyAndThreeLayerReconciliation() throws Exception {
        // 1. Upload invoice PDF
        byte[] pdf1 = "%PDF-1.4\n%invoice-one\n%%EOF".getBytes(StandardCharsets.UTF_8);
        String invoiceId = uploadInvoicePdf("hoa-don-1.pdf", pdf1);

        // 2. RBAC: MANAGER & ADMIN cannot trigger AI extraction
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TriggerExtractionRequest(null, "COMPLETE_VALID"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TriggerExtractionRequest(null, "COMPLETE_VALID"))))
                .andExpect(status().isForbidden());

        // 3. ACCOUNTANT triggers Mock AI (COMPLETE_VALID)
        MvcResult extractRes = mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TriggerExtractionRequest(null, "COMPLETE_VALID"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobStatus").value("SUCCEEDED"))
                .andExpect(jsonPath("$.data.provider").value("MOCK_AI"))
                .andExpect(jsonPath("$.data.simulated").value(true))
                .andExpect(jsonPath("$.data.attemptNo").value(1))
                .andExpect(jsonPath("$.data.extractedData.items.length()").value(2))
                .andReturn();
        String jobId = objectMapper.readTree(extractRes.getResponse().getContentAsString())
                .path("data").path("jobId").asText();

        // Check Job status endpoint & confirm AI did NOT auto-overwrite invoice financial fields
        mockMvc.perform(get("/api/v1/ai-extraction/jobs/" + jobId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCEEDED"));

        mockMvc.perform(get("/api/v1/invoices/" + invoiceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.processingStatus").value("NEEDS_REVIEW"))
                .andExpect(jsonPath("$.data.approvalStatus").value("NOT_SUBMITTED"))
                .andExpect(jsonPath("$.data.invoiceNumber").isEmpty());

        // 4. Retry with SIMULATE_FAILURE -> job FAILED, invoice AI_FAILED, history keeps attempt 1 & 2
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction/retry")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TriggerExtractionRequest(null, "SIMULATE_FAILURE"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobStatus").value("FAILED"))
                .andExpect(jsonPath("$.data.errorCode").value("MOCK_AI_SIMULATED_FAILURE"));

        mockMvc.perform(get("/api/v1/invoices/" + invoiceId + "/ai-extraction/history")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2));

        // 5. Retry with MULTI_LINE_MULTI_VAT (attempt 2 result)
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new TriggerExtractionRequest(null, "MULTI_LINE_MULTI_VAT"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobStatus").value("SUCCEEDED"))
                .andExpect(jsonPath("$.data.extractedData.items.length()").value(4));

        // 6. Evaluate field accuracy manually
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction/evaluate")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new EvaluateFieldsRequest(List.of(
                                new EvaluateFieldItem("sellerTaxCode", "0108456789"),
                                new EvaluateFieldItem("invoiceSeries", "1C26TMV")
                        )))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].exactMatch").value(true));

        // 7. Apply WITHOUT confirmApply=true -> 400
        ApplyExtractionRequest unconfirmed = new ApplyExtractionRequest(
                false, supplier.getId(), category.getId(), "1C26TMV", "00001001",
                LocalDate.now().minusDays(2), LocalDate.now().plusDays(15),
                supplier.getName(), supplier.getTaxCode(), "Hà Nội", "19034567890011",
                "Công ty CP Mẫu AIMS", "0109988999", null, "Test", null,
                List.of(new InvoiceItemRequest("Dịch vụ CNTT", "Gói", BigDecimal.ONE, new BigDecimal("10000000"), BigDecimal.ZERO, null, "VAT_10"))
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction/apply")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(unconfirmed)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("CONFIRMATION_REQUIRED"));

        // 8. Apply WITH confirmApply=true (intentionally wrong buyerTaxCode "0109988999" & unverified bank account)
        ApplyExtractionRequest confirmed = new ApplyExtractionRequest(
                true, supplier.getId(), category.getId(), "1C26TMV", "00001001",
                LocalDate.now().minusDays(2), LocalDate.now().plusDays(15),
                supplier.getName(), supplier.getTaxCode(), "Hà Nội", "19034567890011",
                "Công ty CP Mẫu AIMS", "0109988999", null, "Áp dụng sau rà soát", null,
                List.of(
                        new InvoiceItemRequest("Máy in HP", "Chiếc", new BigDecimal("2"), new BigDecimal("5000000"), BigDecimal.ZERO, null, "VAT_8"),
                        new InvoiceItemRequest("Dịch vụ bảo trì", "Gói", BigDecimal.ONE, new BigDecimal("15000000"), BigDecimal.ZERO, null, "VAT_10")
                )
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction/apply")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(confirmed)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(27300000.0))
                .andExpect(jsonPath("$.data.approvalStatus").value("NOT_SUBMITTED"))
                .andExpect(jsonPath("$.data.processingStatus").value("NEEDS_REVIEW"));

        // 9. Verify Reconciliation automatically ran and detected HARD_BLOCK (buyer tax mismatch) + WARNING (unverified bank)
        MvcResult recRes = mockMvc.perform(get("/api/v1/invoices/" + invoiceId + "/reconciliation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canSubmitForApproval").value(false))
                .andExpect(jsonPath("$.data.summary.openHardBlockCount").value(1))
                .andReturn();
        JsonNode alertsNode = objectMapper.readTree(recRes.getResponse().getContentAsString()).path("data").path("alerts");
        String hardBlockAlertId = null;
        String bankWarningAlertId = null;
        for (JsonNode n : alertsNode) {
            if ("REC_BUYER_TAX_CODE_MISMATCH".equals(n.path("ruleCode").asText())) {
                hardBlockAlertId = n.path("alertId").asText();
            }
            if ("REC_SUPPLIER_BANK_UNVERIFIED".equals(n.path("ruleCode").asText())) {
                bankWarningAlertId = n.path("alertId").asText();
            }
        }
        assertThat(hardBlockAlertId).isNotNull();
        assertThat(bankWarningAlertId).isNotNull();

        // 10. Re-running reconciliation does NOT duplicate alerts
        int beforeAlertCount = alertsNode.size();
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/reconciliation/rerun")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alerts.length()").value(beforeAlertCount));

        // 11. Trying to OVERRIDE a HARD_BLOCK alert -> 400 HARD_BLOCK_CANNOT_OVERRIDE
        mockMvc.perform(post("/api/v1/reconciliation-alerts/" + hardBlockAlertId + "/handle")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HandleAlertRequest("OVERRIDE", "Cố tình bỏ qua lỗi chặn cứng"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("HARD_BLOCK_CANNOT_OVERRIDE"));

        // 12. MANAGER cannot handle alert -> 403
        mockMvc.perform(post("/api/v1/reconciliation-alerts/" + bankWarningAlertId + "/handle")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HandleAlertRequest("ACKNOWLEDGE", "Đã kiểm tra"))))
                .andExpect(status().isForbidden());

        // 13. ACCOUNTANT acknowledges NON_BLOCKING warning -> ACKNOWLEDGED
        mockMvc.perform(post("/api/v1/reconciliation-alerts/" + bankWarningAlertId + "/handle")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HandleAlertRequest("ACKNOWLEDGE", "Đã xác nhận STK mới với nhà cung cấp"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACKNOWLEDGED"))
                .andExpect(jsonPath("$.data.handledByName").value("Accountant AI"));

        // 14. Global alerts list & detail API
        mockMvc.perform(get("/api/v1/reconciliation/alerts?severity=CRITICAL&status=OPEN")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        mockMvc.perform(get("/api/v1/reconciliation/alerts/" + hardBlockAlertId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ruleCode").value("REC_BUYER_TAX_CODE_MISMATCH"));

        // 15. Fix buyerTaxCode on invoice -> auto re-run resolves REC_BUYER_TAX_CODE_MISMATCH & enables submission
        ApplyExtractionRequest fixedBuyerTax = new ApplyExtractionRequest(
                true, supplier.getId(), category.getId(), "1C26TMV", "00001001",
                LocalDate.now().minusDays(2), LocalDate.now().plusDays(15),
                supplier.getName(), supplier.getTaxCode(), "Hà Nội", "19034567890011",
                "Công ty CP Mẫu AIMS", "0109988776", null, "Đã sửa đúng MST mua", null,
                List.of(
                        new InvoiceItemRequest("Máy in HP", "Chiếc", new BigDecimal("2"), new BigDecimal("5000000"), BigDecimal.ZERO, null, "VAT_8"),
                        new InvoiceItemRequest("Dịch vụ bảo trì", "Gói", BigDecimal.ONE, new BigDecimal("15000000"), BigDecimal.ZERO, null, "VAT_10")
                )
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/ai-extraction/apply")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(fixedBuyerTax)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/invoices/" + invoiceId + "/reconciliation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canSubmitForApproval").value(true))
                .andExpect(jsonPath("$.data.summary.openHardBlockCount").value(0));
    }

    @Test
    void detectsFileDuplicateSoftDuplicateRoundingToleranceAndTotalMismatchSoftOverride() throws Exception {
        byte[] sharedPdf = "%PDF-1.4\n%duplicate-file-content\n%%EOF".getBytes(StandardCharsets.UTF_8);
        String inv1Id = uploadInvoicePdf("dup-1.pdf", sharedPdf);
        String inv2Id = uploadInvoicePdf("dup-2.pdf", sharedPdf);

        // Run reconciliation on inv2 -> detects REC_FILE_DUPLICATE (HARD_BLOCK)
        mockMvc.perform(post("/api/v1/invoices/" + inv2Id + "/reconciliation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alerts[?(@.ruleCode=='REC_FILE_DUPLICATE')].blockingPolicy").value("HARD_BLOCK"));

        // Populate inv1 & inv2 with same sellerTaxCode, same issueDate, same totalAmount, DIFFERENT invoiceNumber -> REC_SOFT_DUPLICATE
        LocalDate issueDate = LocalDate.now().minusDays(3);
        LocalDate dueDate = LocalDate.now().plusDays(10);
        jdbcTemplate.update(
                "UPDATE invoices SET supplier_id=?, seller_tax_code=?, buyer_tax_code=?, invoice_series=?, invoice_number=?, issue_date=?, due_date=?, subtotal=10000000, vat_amount=1000000, total_amount=11000000 WHERE id=?",
                supplier.getId(), supplier.getTaxCode(), "0109988776", "1C26AAA", "00000111", issueDate, dueDate, UUID.fromString(inv1Id)
        );
        jdbcTemplate.update(
                "UPDATE invoices SET supplier_id=?, seller_tax_code=?, buyer_tax_code=?, invoice_series=?, invoice_number=?, issue_date=?, due_date=?, subtotal=10000000, vat_amount=1000000, total_amount=11000000 WHERE id=?",
                supplier.getId(), supplier.getTaxCode(), "0109988776", "1C26AAA", "00000222", issueDate, dueDate, UUID.fromString(inv2Id)
        );
        // Add line item to inv2 that totals 11,000,003 (3 VND rounding diff <= 5 VND -> INFO REC_ROUNDING_TOLERANCE)
        jdbcTemplate.update(
                "INSERT INTO invoice_items (invoice_id, line_no, item_name, quantity, unit_price, discount_amount, line_subtotal, tax_rate_code, vat_amount, line_total) VALUES (?, 1, 'Hàng A', 1, 10000003, 0, 10000003, 'VAT_10', 1000000.30, 11000003.30)",
                UUID.fromString(inv2Id)
        );

        mockMvc.perform(post("/api/v1/invoices/" + inv2Id + "/reconciliation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alerts[?(@.ruleCode=='REC_SOFT_DUPLICATE')].severity").value("WARNING"))
                .andExpect(jsonPath("$.data.alerts[?(@.ruleCode=='REC_ROUNDING_TOLERANCE')].severity").value("INFO"));

        // Now set inv2 total_amount to 11,500,000 (> 5 VND diff -> CRITICAL SOFT_OVERRIDE REC_TOTAL_MISMATCH)
        jdbcTemplate.update("UPDATE invoices SET total_amount = 11500000 WHERE id = ?", UUID.fromString(inv2Id));
        MvcResult mismatchRes = mockMvc.perform(post("/api/v1/invoices/" + inv2Id + "/reconciliation")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alerts[?(@.ruleCode=='REC_TOTAL_MISMATCH')].blockingPolicy").value("SOFT_OVERRIDE"))
                .andReturn();

        String mismatchAlertId = null;
        for (JsonNode n : objectMapper.readTree(mismatchRes.getResponse().getContentAsString()).path("data").path("alerts")) {
            if ("REC_TOTAL_MISMATCH".equals(n.path("ruleCode").asText())) {
                mismatchAlertId = n.path("alertId").asText();
            }
        }
        assertThat(mismatchAlertId).isNotNull();

        // Short reason < 10 chars -> 400
        mockMvc.perform(post("/api/v1/reconciliation-alerts/" + mismatchAlertId + "/handle")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HandleAlertRequest("OVERRIDE", "ngắn"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("OVERRIDE_REASON_TOO_SHORT"));

        // Valid reason >= 10 chars -> OVERRIDDEN
        mockMvc.perform(post("/api/v1/reconciliation-alerts/" + mismatchAlertId + "/handle")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new HandleAlertRequest("OVERRIDE", "Chênh lệch phí vận chuyển phụ thu đã có biên bản xác nhận"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("OVERRIDDEN"));
    }

    private String uploadInvoicePdf(String filename, byte[] bytes) throws Exception {
        MockMultipartFile pdf = new MockMultipartFile("file", filename, "application/pdf", bytes);
        MvcResult res = mockMvc.perform(multipart("/api/v1/invoices/upload")
                        .file(pdf)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("id").asText();
    }

    private void ensureTaxRate(String code, String label, BigDecimal rate, boolean taxable) {
        if (!taxRateRepository.existsById(code)) {
            TaxRate tr = new TaxRate();
            tr.setCode(code);
            tr.setLabel(label);
            tr.setRatePercent(rate);
            tr.setTaxable(taxable);
            tr.setActive(true);
            taxRateRepository.save(tr);
        }
    }

    private User createUser(String email, String rawPassword, String fullName, UserRole role) {
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPassword));
        u.setFullName(fullName);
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
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("accessToken").asText();
    }
}
