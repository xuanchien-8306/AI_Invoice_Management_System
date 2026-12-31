package com.aims.modules.report;

import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.file.service.ObjectStorageService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.payment.dto.PaymentDtos.CreatePaymentRequest;
import com.aims.modules.payment.entity.PaymentMethod;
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
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DashboardReportsAuditNotificationIntegrationTest {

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

    private User accountant;
    private User manager;
    private String accountantToken;
    private String managerToken;
    private String adminToken;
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

        ensureTaxRate("VAT_8", "Thuế GTGT 8%", new BigDecimal("8.00"), true);
        ensureTaxRate("VAT_10", "Thuế GTGT 10%", new BigDecimal("10.00"), true);

        category = categoryRepository.findAll().stream().findFirst().orElseGet(() -> {
            ExpenseCategory c = new ExpenseCategory();
            c.setCode("CP-RPT");
            c.setName("Chi phí báo cáo kiểm thử");
            c.setActive(true);
            return categoryRepository.save(c);
        });

        accountant = createUser("acc@rpt.local", "Acc@123456", "Kế toán Báo cáo", UserRole.ACCOUNTANT);
        manager = createUser("mgr@rpt.local", "Mgr@123456", "Quản lý Báo cáo", UserRole.MANAGER);
        createUser("adm@rpt.local", "Adm@123456", "Admin Báo cáo", UserRole.ADMIN);

        supplier = new Supplier();
        supplier.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        supplier.setTaxCode("0106666777");
        supplier.setNormalizedTaxCode("0106666777");
        supplier.setName("NCC Báo Cáo Kiểm Thử");
        supplier.setStatus(SupplierStatus.ACTIVE);
        supplier.setCreatedBy(accountant.getId());
        supplier = supplierRepository.save(supplier);

        accountantToken = login("acc@rpt.local", "Acc@123456");
        managerToken = login("mgr@rpt.local", "Mgr@123456");
        adminToken = login("adm@rpt.local", "Adm@123456");
    }

    @Test
    void dashboardReportsExportAuditChainAndNotificationsEndToEnd() throws Exception {
        // 1. Create an approved & partially paid overdue invoice (10M + 10% VAT = 11M; paid 4M; remaining 7M; overdue 10 days)
        String inv1Id = createInvoice("1C26RPT", "00000001", LocalDate.now().minusDays(20), LocalDate.now().minusDays(10), "VAT_10", new BigDecimal("10000000"));
        mockMvc.perform(post("/api/v1/invoices/" + inv1Id + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + inv1Id + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + inv1Id + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk());

        // Pay 2 installments (2M + 2M = 4M) to confirm no double-counting in dashboard/reports
        mockMvc.perform(post("/api/v1/invoices/" + inv1Id + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "rpt-pay-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePaymentRequest(
                                LocalDate.now(), new BigDecimal("2000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-R1", false))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/v1/invoices/" + inv1Id + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "rpt-pay-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePaymentRequest(
                                LocalDate.now(), new BigDecimal("2000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-R2", false))))
                .andExpect(status().isCreated());

        // Create a draft (unapproved) invoice (5M + 8% VAT = 5.4M) -> should NOT appear in Input VAT Report
        createInvoice("1C26RPT", "00000002", LocalDate.now().minusDays(2), LocalDate.now().plusDays(15), "VAT_8", new BigDecimal("5000000"));

        // 2. Dashboard KPI: MANAGER gets FINANCIAL scope (total=16.4M, paid=4M, unpaid=12.4M, overdue=1 / 7M)
        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.roleScope").value("FINANCIAL"))
                .andExpect(jsonPath("$.data.totalInvoices").value(2))
                .andExpect(jsonPath("$.data.totalInvoiceAmount").value(16400000.0))
                .andExpect(jsonPath("$.data.totalPaidAmount").value(4000000.0))
                .andExpect(jsonPath("$.data.overdueCount").value(1))
                .andExpect(jsonPath("$.data.overdueAmount").value(7000000.0));

        // ADMIN gets SYSTEM scope
        mockMvc.perform(get("/api/v1/dashboard/summary")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.roleScope").value("SYSTEM"))
                .andExpect(jsonPath("$.data.systemMetrics.totalUsers").value(3));

        // 3. Reports RBAC: ADMIN forbidden on financial reports
        mockMvc.perform(get("/api/v1/reports/ap-aging")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // AP Aging: inv1 in OVERDUE_1_15 (7M remaining), inv2 in NOT_DUE (5.4M)
        mockMvc.perform(get("/api/v1/reports/ap-aging")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.summary.overdue1To15Amount").value(7000000.0))
                .andExpect(jsonPath("$.data.summary.notDueAmount").value(5400000.0))
                .andExpect(jsonPath("$.data.summary.totalRemainingAmount").value(12400000.0));

        // Expense Report
        mockMvc.perform(get("/api/v1/reports/expenses")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalAmount").value(16400000.0))
                .andExpect(jsonPath("$.data.totalPaid").value(4000000.0))
                .andExpect(jsonPath("$.data.totalRemaining").value(12400000.0));

        // Input VAT Report: ONLY APPROVED invoice (inv1: taxable 10M, VAT 1M, total 11M)
        mockMvc.perform(get("/api/v1/reports/input-vat")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalTaxableAmount").value(10000000.0))
                .andExpect(jsonPath("$.data.totalVatAmount").value(1000000.0))
                .andExpect(jsonPath("$.data.items.length()").value(1));

        // Supplier Summary Report
        mockMvc.perform(get("/api/v1/reports/suppliers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalSuppliers").value(1))
                .andExpect(jsonPath("$.data.totalInvoiced").value(16400000.0))
                .andExpect(jsonPath("$.data.items[0].overdueCount").value(1));

        // 4. CSV & XLSX Export
        MvcResult csvRes = mockMvc.perform(get("/api/v1/reports/export?type=INPUT_VAT&format=CSV")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andReturn();
        byte[] csvBytes = csvRes.getResponse().getContentAsByteArray();
        assertThat(csvBytes[0]).isEqualTo((byte) 0xEF);

        MvcResult xlsxRes = mockMvc.perform(get("/api/v1/reports/export?type=EXPENSE&format=XLSX")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andReturn();
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsxRes.getResponse().getContentAsByteArray()))) {
            assertThat(wb.getSheetName(0)).isEqualTo("BaoCao_ChiPhi");
            assertThat(wb.getSheetAt(0).getLastRowNum()).isGreaterThanOrEqualTo(3);
        }

        // 5. Audit Log Query + RBAC + Hash Chain Verification
        mockMvc.perform(get("/api/v1/audit-logs/verify-chain")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.valid").value(true));

        // ACCOUNTANT cannot verify-chain or export audit logs
        mockMvc.perform(get("/api/v1/audit-logs/verify-chain")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isForbidden());

        // ACCOUNTANT sees only own audit records
        MvcResult accAuditRes = mockMvc.perform(get("/api/v1/audit-logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode accAuditItems = objectMapper.readTree(accAuditRes.getResponse().getContentAsString()).path("data").path("items");
        assertThat(accAuditItems.size()).isGreaterThan(0);
        for (JsonNode n : accAuditItems) {
            assertThat(n.path("actorId").asText()).isEqualTo(accountant.getId().toString());
        }

        // 6. Notifications: MANAGER received INVOICE_SUBMITTED + PAYMENT_RECORDED; ACCOUNTANT received INVOICE_APPROVED
        MvcResult mgrNotifRes = mockMvc.perform(get("/api/v1/notifications?unreadOnly=true")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode mgrNotifs = objectMapper.readTree(mgrNotifRes.getResponse().getContentAsString()).path("data").path("items");
        assertThat(mgrNotifs.size()).isGreaterThanOrEqualTo(3);
        String mgrNotifId = mgrNotifs.get(0).path("id").asText();

        // Ownership enforcement: ACCOUNTANT cannot mark MANAGER's notification read -> 403
        mockMvc.perform(patch("/api/v1/notifications/" + mgrNotifId + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isForbidden());

        // MANAGER marks single notification read, then read-all -> unreadCount == 0
        mockMvc.perform(patch("/api/v1/notifications/" + mgrNotifId + "/read")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.read").value(true));

        mockMvc.perform(patch("/api/v1/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").value(0));
    }

    @Test
    void rbacMatrixBlocksUnauthorizedRolesAcrossAllCoreEndpoints() throws Exception {
        // ADMIN is strictly blocked from financial pages/APIs (invoices, payments, reconciliation, reports)
        mockMvc.perform(get("/api/v1/invoices").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/payments").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reconciliation/alerts").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reconciliation-alerts").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reports/expenses").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reports/input-vat").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reports/suppliers").header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // ACCOUNTANT & MANAGER are blocked from ADMIN user management
        mockMvc.perform(get("/api/v1/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/users").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isForbidden());

        // Both alias paths for reconciliation alerts work for ACCOUNTANT & MANAGER
        mockMvc.perform(get("/api/v1/reconciliation-alerts").header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/reconciliation/alerts").header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk());
    }

    private String createInvoice(String series, String number, LocalDate issueDate, LocalDate dueDate, String taxCode, BigDecimal amount) throws Exception {
        SaveInvoiceRequest req = new SaveInvoiceRequest(
                supplier.getId(), category.getId(), InvoiceType.STANDARD, null,
                series, number, null, null, issueDate, dueDate,
                supplier.getName(), supplier.getTaxCode(), "Hà Nội", null,
                "Công ty CP Mẫu AIMS", "0109988776",
                BigDecimal.ZERO, BigDecimal.ZERO, null, "Report test", null,
                List.of(new InvoiceItemRequest("Dịch vụ kiểm thử", "Gói", BigDecimal.ONE, amount, BigDecimal.ZERO, null, taxCode))
        );
        MvcResult res = mockMvc.perform(post("/api/v1/invoices")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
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
