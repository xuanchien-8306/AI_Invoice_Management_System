package com.aims.modules.supplier;

import com.aims.config.settings.dto.SettingsDtos.SaveExpenseCategoryRequest;
import com.aims.config.settings.dto.SettingsDtos.SaveTaxRateRequest;
import com.aims.config.settings.dto.SettingsDtos.UpdateCompanyProfileRequest;
import com.aims.config.settings.dto.SettingsDtos.UpdateConfigurationRequest;
import com.aims.modules.audit.repository.AuditLogRepository;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.auth.repository.RefreshTokenRepository;
import com.aims.modules.supplier.dto.SupplierDtos.SaveBankAccountRequest;
import com.aims.modules.supplier.dto.SupplierDtos.SaveSupplierRequest;
import com.aims.modules.supplier.dto.SupplierDtos.UpdateSupplierStatusRequest;
import com.aims.modules.supplier.dto.SupplierDtos.VerifyBankAccountRequest;
import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SettingsAndSupplierIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private RefreshTokenRepository refreshTokenRepository;
    @Autowired
    private SupplierBankAccountRepository bankAccountRepository;
    @Autowired
    private SupplierRepository supplierRepository;
    @Autowired
    private AuditLogRepository auditLogRepository;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String adminToken;
    private String accountantToken;
    private String managerToken;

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
        bankAccountRepository.deleteAll();
        supplierRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        auditLogRepository.deleteAll();
        jdbcTemplate.execute("UPDATE company_profile SET updated_by = NULL");
        jdbcTemplate.execute("UPDATE system_configurations SET updated_by = NULL");
        userRepository.deleteAll();

        createUser("admin@it.local", "Admin@1234", "Admin IT", UserRole.ADMIN);
        createUser("accountant@it.local", "Acc@123456", "Accountant IT", UserRole.ACCOUNTANT);
        createUser("manager@it.local", "Mgr@123456", "Manager IT", UserRole.MANAGER);

        adminToken = login("admin@it.local", "Admin@1234");
        accountantToken = login("accountant@it.local", "Acc@123456");
        managerToken = login("manager@it.local", "Mgr@123456");
    }

    @Test
    void settingsEndpoints_rbacAndCrudAndAuditLog() throws Exception {
        // ADMIN updates company profile; ACCOUNTANT is forbidden
        UpdateCompanyProfileRequest profileReq = new UpdateCompanyProfileRequest(
                "Công ty CP Kiểm thử AIMS",
                "0319999999",
                "Quận 1, TP.HCM",
                "ketoan@it.local",
                "0280000999",
                "Bank Mẫu",
                "000999888777",
                (short) 1
        );

        mockMvc.perform(put("/api/v1/company-profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profileReq)))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/v1/company-profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(profileReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.taxCode").value("0319999999"))
                .andExpect(jsonPath("$.data.contactEmail").value("ketoan@it.local"));

        // Any authenticated role can read company profile
        mockMvc.perform(get("/api/v1/company-profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.legalName").value("Công ty CP Kiểm thử AIMS"));

        // Tax rate create & search
        SaveTaxRateRequest taxReq = new SaveTaxRateRequest(
                "VAT_IT_12", "Thuế kiểm thử 12%", new BigDecimal("12.00"), true, null, null, true
        );
        mockMvc.perform(post("/api/v1/tax-rates")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(taxReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.code").value("VAT_IT_12"));

        mockMvc.perform(get("/api/v1/tax-rates?q=VAT_IT_12")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));

        // Expense category create & duplicate conflict
        SaveExpenseCategoryRequest catReq = new SaveExpenseCategoryRequest("CP-IT-01", "Chi phí kiểm thử", "Mô tả");
        mockMvc.perform(post("/api/v1/expense-categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(catReq)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/expense-categories")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(catReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("CATEGORY_CODE_EXISTS"));

        // Non-editable config key blocked
        mockMvc.perform(put("/api/v1/configurations/unknown_protected_key")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateConfigurationRequest("100"))))
                .andExpect(status().isForbidden());

        assertThat(auditLogRepository.count()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void supplierAndBankAccountMakerChecker_fullFlowAndRbac() throws Exception {
        SaveSupplierRequest createReq = new SaveSupplierRequest(
                SupplierType.DOMESTIC_ENTERPRISE,
                "0108888888",
                "Công ty TNHH NCC Kiểm thử",
                "Hà Nội",
                "Nguyễn Văn A",
                "0240000888",
                "ncc@it.local",
                30
        );

        // ADMIN and MANAGER cannot create suppliers (ACCOUNTANT only per SRS)
        mockMvc.perform(post("/api/v1/suppliers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isForbidden());

        // ACCOUNTANT creates supplier
        MvcResult createdRes = mockMvc.perform(post("/api/v1/suppliers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.taxCode").value("0108888888"))
                .andReturn();

        UUID supplierId = UUID.fromString(
                objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("data").get("id").asText()
        );

        // Duplicate MST returns 409
        mockMvc.perform(post("/api/v1/suppliers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("TAX_CODE_ALREADY_EXISTS"));

        // Search & Pagination
        mockMvc.perform(get("/api/v1/suppliers?q=0108888888&status=ACTIVE&page=0&size=10")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").value(1));

        // Maker (ACCOUNTANT) adds bank account -> PENDING_VERIFICATION
        SaveBankAccountRequest bankReq = new SaveBankAccountRequest(
                "Ngân hàng Kiểm thử", "CN 1", "999888777666", "CONG TY TNHH NCC KIEM THU", true
        );
        MvcResult bankRes = mockMvc.perform(post("/api/v1/suppliers/" + supplierId + "/bank-accounts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(bankReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.verificationStatus").value("PENDING_VERIFICATION"))
                .andReturn();

        UUID bankId = UUID.fromString(
                objectMapper.readTree(bankRes.getResponse().getContentAsString()).get("data").get("id").asText()
        );

        // ACCOUNTANT cannot verify bank account (403)
        mockMvc.perform(patch("/api/v1/supplier-bank-accounts/" + bankId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accountantToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyBankAccountRequest(BankVerificationStatus.VERIFIED, null))))
                .andExpect(status().isForbidden());

        // Checker (MANAGER, different user) verifies bank account -> VERIFIED
        mockMvc.perform(patch("/api/v1/supplier-bank-accounts/" + bankId + "/verify")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new VerifyBankAccountRequest(BankVerificationStatus.VERIFIED, null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"));

        // MANAGER marks supplier SUSPENDED with mandatory reason >= 10 chars
        mockMvc.perform(patch("/api/v1/suppliers/" + supplierId + "/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new UpdateSupplierStatusRequest(SupplierStatus.SUSPENDED, "Tạm khóa để rà soát hồ sơ pháp lý định kỳ")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUSPENDED"));

        assertThat(auditLogRepository.count()).isGreaterThanOrEqualTo(4);
    }

    private void createUser(String email, String rawPwd, String name, UserRole role) {
        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPwd));
        u.setFullName(name);
        u.setRole(role);
        u.setStatus(UserStatus.ACTIVE);
        userRepository.save(u);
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
