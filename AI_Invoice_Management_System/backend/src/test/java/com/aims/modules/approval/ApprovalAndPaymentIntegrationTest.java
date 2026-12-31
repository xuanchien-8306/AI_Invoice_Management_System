package com.aims.modules.approval;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.approval.dto.ApprovalDtos.DecisionRequest;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.file.service.ObjectStorageService;
import com.aims.modules.invoice.dto.InvoiceDtos.InvoiceItemRequest;
import com.aims.modules.invoice.dto.InvoiceDtos.SaveInvoiceRequest;
import com.aims.modules.invoice.entity.InvoiceType;
import com.aims.modules.payment.dto.PaymentDtos.CreatePaymentRequest;
import com.aims.modules.payment.dto.PaymentDtos.VoidPaymentRequest;
import com.aims.modules.payment.entity.PaymentMethod;
import com.aims.modules.payment.service.PaymentService;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApprovalAndPaymentIntegrationTest {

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
    @Autowired
    private PaymentService paymentService;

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

        ensureTaxRate("VAT_0", "Thuế GTGT 0%", BigDecimal.ZERO, true);
        ensureTaxRate("VAT_10", "Thuế GTGT 10%", new BigDecimal("10.00"), true);

        category = categoryRepository.findAll().stream().findFirst().orElseGet(() -> {
            ExpenseCategory c = new ExpenseCategory();
            c.setCode("CP-AP");
            c.setName("Chi phí kiểm thử Approval/Payment");
            c.setActive(true);
            return categoryRepository.save(c);
        });

        accountant = createUser("acc@ap.local", "Acc@123456", "Kế toán AIMS", UserRole.ACCOUNTANT);
        manager = createUser("mgr@ap.local", "Mgr@123456", "Quản lý AIMS", UserRole.MANAGER);
        createUser("adm@ap.local", "Adm@123456", "Admin AIMS", UserRole.ADMIN);

        supplier = new Supplier();
        supplier.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        supplier.setTaxCode("0108888999");
        supplier.setNormalizedTaxCode("0108888999");
        supplier.setName("NCC Kiểm thử Phê duyệt & Thanh toán");
        supplier.setStatus(SupplierStatus.ACTIVE);
        supplier.setCreatedBy(accountant.getId());
        supplier = supplierRepository.save(supplier);

        accountantToken = login("acc@ap.local", "Acc@123456");
        managerToken = login("mgr@ap.local", "Mgr@123456");
        adminToken = login("adm@ap.local", "Adm@123456");
    }

    @Test
    void fullApprovalSodLockRevokeAndMultiInstallmentIdempotentPaymentFlow() throws Exception {
        // 1. Create a 100,000,000 VND invoice (VAT_0 for clean 100M math)
        String invoiceId = createDraftInvoice("1C26AP1", "00000100", new BigDecimal("100000000"), "0109988776");

        // 2. Submit before VERIFIED -> 422 INVOICE_NOT_VERIFIED
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("INVOICE_NOT_VERIFIED"));

        // 3. Verify invoice, then submit -> PENDING_APPROVAL
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("PENDING_APPROVAL"));

        // 4. RBAC: ACCOUNTANT & ADMIN cannot approve -> 403
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // 5. SoD Enforcement: simulate invoice created_by == manager -> MANAGER cannot self-approve (403)
        jdbcTemplate.update("UPDATE invoices SET created_by = ? WHERE id = ?", manager.getId(), UUID.fromString(invoiceId));
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("Tự duyệt"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("SOD_SELF_APPROVAL_FORBIDDEN"));
        // Restore created_by to accountant
        jdbcTemplate.update("UPDATE invoices SET created_by = ? WHERE id = ?", accountant.getId(), UUID.fromString(invoiceId));

        // 6. MANAGER requests revision (short reason -> 400; valid reason -> REVISION_REQUESTED)
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/request-revision")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("ngắn"))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/request-revision")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("Đề nghị bổ sung ghi chú hợp đồng chi tiết hơn"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("REVISION_REQUESTED"))
                .andExpect(jsonPath("$.data.processingStatus").value("NEEDS_REVIEW"));

        // 7. Re-verify, re-submit (round 2), and MANAGER approves -> APPROVED
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("Hồ sơ hợp lệ, đồng ý chi"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("APPROVED"));

        // 8. Financial Data Lock: cannot edit approved invoice (409 INVOICE_APPROVED_LOCKED)
        SaveInvoiceRequest editAttempt = new SaveInvoiceRequest(
                supplier.getId(), category.getId(), InvoiceType.STANDARD, null,
                "1C26AP1", "00000100", null, null, LocalDate.now().minusDays(2), LocalDate.now().plusDays(15),
                supplier.getName(), supplier.getTaxCode(), null, null, "Công ty CP Mẫu AIMS", "0109988776",
                BigDecimal.ZERO, BigDecimal.ZERO, null, "Sửa trái phép", null,
                List.of(new InvoiceItemRequest("Sửa", "Gói", BigDecimal.ONE, new BigDecimal("50000000"), BigDecimal.ZERO, null, "VAT_0"))
        );
        mockMvc.perform(put("/api/v1/invoices/" + invoiceId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editAttempt)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("INVOICE_APPROVED_LOCKED"));

        // 9. Revoke Approval while UNPAID -> REVISION_REQUESTED, then re-approve
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/revoke-approval")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("Thu hồi duyệt để cập nhật lại mã dự án"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approvalStatus").value("REVISION_REQUESTED"));

        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk());

        // 10. Payment Management: missing Idempotency-Key -> 400
        CreatePaymentRequest cashWarnReq = new CreatePaymentRequest(
                LocalDate.now(), new BigDecimal("30000000"), PaymentMethod.CASH, null, "PC-001", false
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cashWarnReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_REQUIRED"));

        // 11. CASH >= 20M without confirmWarning -> 422
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-cash-warn-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cashWarnReq)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_WARNING_CONFIRMATION_REQUIRED"));

        // 12. Installment 1: 30,000,000 BANK_TRANSFER -> 201 Created, PARTIALLY_PAID
        CreatePaymentRequest p1 = new CreatePaymentRequest(
                LocalDate.now(), new BigDecimal("30000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-001", false
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(p1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.idempotentReplay").value(false))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paidAmount").value(30000000.0))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.remainingAmount").value(70000000.0))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paymentStatus").value("PARTIALLY_PAID"));

        // 13. Idempotency Retry (same key + same payload) -> 200 OK replay, no duplicate row
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(p1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.idempotentReplay").value(true))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paidAmount").value(30000000.0));

        // 14. Idempotency Conflict (same key + different amount) -> 409
        CreatePaymentRequest p1Diff = new CreatePaymentRequest(
                LocalDate.now(), new BigDecimal("25000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-001", false
        );
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(p1Diff)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_CONFLICT"));

        // 15. Revoke approval after payment -> 409 INVOICE_HAS_PAYMENTS
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/revoke-approval")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new DecisionRequest("Thử thu hồi sau khi đã thanh toán"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("INVOICE_HAS_PAYMENTS"));

        // 16. Installment 2: 20M -> paid 50M; Overpayment 60M -> 409; Installment 3: 50M -> PAID
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePaymentRequest(
                                LocalDate.now(), new BigDecimal("20000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-002", false))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paidAmount").value(50000000.0));

        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-over")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePaymentRequest(
                                LocalDate.now(), new BigDecimal("60000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-OVER", false))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_EXCEEDS_REMAINING"));

        MvcResult p3Res = mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .header("Idempotency-Key", "idem-key-3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePaymentRequest(
                                LocalDate.now(), new BigDecimal("50000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-003", false))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paymentStatus").value("PAID"))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.remainingAmount").value(0.0))
                .andReturn();
        String payment3Id = objectMapper.readTree(p3Res.getResponse().getContentAsString())
                .path("data").path("paymentId").asText();

        // 17. Void Payment 3 (50M): MANAGER forbidden -> 403; ACCOUNTANT voids -> PARTIALLY_PAID (remaining 50M)
        mockMvc.perform(post("/api/v1/payments/" + payment3Id + "/void")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VoidPaymentRequest("Quản lý không có quyền hủy bút toán"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/payments/" + payment3Id + "/void")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VoidPaymentRequest("Ghi nhầm đợt thanh toán số 3, ngân hàng hoàn trả"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("VOIDED"))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paidAmount").value(50000000.0))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.remainingAmount").value(50000000.0))
                .andExpect(jsonPath("$.data.invoicePaymentSummary.paymentStatus").value("PARTIALLY_PAID"));

        // 18. History still preserves all 3 payments (no hard delete)
        mockMvc.perform(get("/api/v1/invoices/" + invoiceId + "/payments")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3));
    }

    @Test
    void concurrentPaymentsAreSerializedByPessimisticLockAndNeverOverpay() throws Exception {
        String invoiceId = createDraftInvoice("1C26CON", "00000200", new BigDecimal("10000000"), "0109988776");
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/submit")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/invoices/" + invoiceId + "/approve")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk());

        UUID invUuid = UUID.fromString(invoiceId);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger();
        AtomicInteger exceededCount = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Runnable worker1 = () -> {
                ready.countDown();
                try {
                    start.await();
                    paymentService.createPayment(
                            invUuid, "concurrent-key-A",
                            new CreatePaymentRequest(LocalDate.now(), new BigDecimal("7000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-A", false),
                            accountant.getId(), "ACCOUNTANT"
                    );
                    successCount.incrementAndGet();
                } catch (BusinessException ex) {
                    if ("PAYMENT_EXCEEDS_REMAINING".equals(ex.getErrorCode())) {
                        exceededCount.incrementAndGet();
                    }
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
            };
            Runnable worker2 = () -> {
                ready.countDown();
                try {
                    start.await();
                    paymentService.createPayment(
                            invUuid, "concurrent-key-B",
                            new CreatePaymentRequest(LocalDate.now(), new BigDecimal("7000000"), PaymentMethod.BANK_TRANSFER, null, "UNC-B", false),
                            accountant.getId(), "ACCOUNTANT"
                    );
                    successCount.incrementAndGet();
                } catch (BusinessException ex) {
                    if ("PAYMENT_EXCEEDS_REMAINING".equals(ex.getErrorCode())) {
                        exceededCount.incrementAndGet();
                    }
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
            };

            Future<?> f1 = pool.submit(worker1);
            Future<?> f2 = pool.submit(worker2);
            ready.await();
            start.countDown();
            f1.get();
            f2.get();
        } finally {
            pool.shutdownNow();
        }

        assertThat(successCount.get()).isEqualTo(1);
        assertThat(exceededCount.get()).isEqualTo(1);

        BigDecimal dbPaid = jdbcTemplate.queryForObject(
                "SELECT paid_amount FROM invoices WHERE id = ?", BigDecimal.class, invUuid);
        assertThat(dbPaid).isEqualByComparingTo("7000000.00");
    }

    private String createDraftInvoice(String series, String number, BigDecimal amount, String buyerTax) throws Exception {
        SaveInvoiceRequest req = new SaveInvoiceRequest(
                supplier.getId(), category.getId(), InvoiceType.STANDARD, null,
                series, number, null, null, LocalDate.now().minusDays(2), LocalDate.now().plusDays(15),
                supplier.getName(), supplier.getTaxCode(), "Hà Nội", null,
                "Công ty CP Mẫu AIMS", buyerTax,
                BigDecimal.ZERO, BigDecimal.ZERO, null, "Test invoice", null,
                List.of(new InvoiceItemRequest("Dịch vụ kiểm thử", "Gói", BigDecimal.ONE, amount, BigDecimal.ZERO, null, "VAT_0"))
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
