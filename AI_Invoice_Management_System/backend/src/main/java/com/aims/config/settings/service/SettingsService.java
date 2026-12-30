package com.aims.config.settings.service;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.dto.SettingsDtos.CompanyProfileResponse;
import com.aims.config.settings.dto.SettingsDtos.ExpenseCategoryResponse;
import com.aims.config.settings.dto.SettingsDtos.SaveExpenseCategoryRequest;
import com.aims.config.settings.dto.SettingsDtos.SaveTaxRateRequest;
import com.aims.config.settings.dto.SettingsDtos.SystemConfigurationResponse;
import com.aims.config.settings.dto.SettingsDtos.TaxRateResponse;
import com.aims.config.settings.dto.SettingsDtos.UpdateCompanyProfileRequest;
import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.entity.TaxRate;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.SystemConfigurationRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.modules.audit.service.AuditService;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class SettingsService {

    private static final Pattern VN_TAX_CODE_PATTERN = Pattern.compile("^(\\d{10}|\\d{10}-\\d{3})$");
    private static final Set<String> EDITABLE_CONFIG_KEYS = Set.of(
            "rounding_tolerance_vnd",
            "non_cash_payment_threshold_vnd",
            "due_reminder_days",
            "monthly_ai_budget_usd",
            "monthly_ai_call_limit"
    );

    private final CompanyProfileRepository companyProfileRepository;
    private final SystemConfigurationRepository configurationRepository;
    private final TaxRateRepository taxRateRepository;
    private final ExpenseCategoryRepository expenseCategoryRepository;
    private final AuditService auditService;

    public SettingsService(
            CompanyProfileRepository companyProfileRepository,
            SystemConfigurationRepository configurationRepository,
            TaxRateRepository taxRateRepository,
            ExpenseCategoryRepository expenseCategoryRepository,
            AuditService auditService
    ) {
        this.companyProfileRepository = companyProfileRepository;
        this.configurationRepository = configurationRepository;
        this.taxRateRepository = taxRateRepository;
        this.expenseCategoryRepository = expenseCategoryRepository;
        this.auditService = auditService;
    }

    // --- 3.1. Company Profile ---

    @Transactional(readOnly = true)
    public CompanyProfileResponse getCompanyProfile() {
        CompanyProfile profile = companyProfileRepository.findById((short) 1)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "COMPANY_PROFILE_NOT_FOUND",
                        "Hồ sơ doanh nghiệp chưa được khởi tạo"
                ));
        return CompanyProfileResponse.from(profile);
    }

    @Transactional
    public CompanyProfileResponse updateCompanyProfile(UpdateCompanyProfileRequest req, UUID actorId, String actorRole) {
        String cleanTaxCode = req.taxCode().trim();
        if (!VN_TAX_CODE_PATTERN.matcher(cleanTaxCode).matches()) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_TAX_CODE",
                    "Mã số thuế doanh nghiệp phải gồm 10 chữ số hoặc 13 ký tự dạng XXXXXXXXXX-XXX"
            );
        }

        CompanyProfile profile = companyProfileRepository.findById((short) 1).orElseGet(CompanyProfile::new);
        CompanyProfileResponse before = profile.getLegalName() != null ? CompanyProfileResponse.from(profile) : null;

        profile.setId((short) 1);
        profile.setLegalName(req.legalName().trim());
        profile.setTaxCode(cleanTaxCode);
        profile.setAddress(trimOrNull(req.address()));
        profile.setContactEmail(trimOrNull(req.contactEmail()));
        profile.setContactPhone(trimOrNull(req.contactPhone()));
        profile.setPrimaryBankName(trimOrNull(req.primaryBankName()));
        profile.setPrimaryBankAccount(trimOrNull(req.primaryBankAccount()));
        profile.setFiscalYearStartMonth(req.fiscalYearStartMonth());
        profile.setUpdatedBy(actorId);

        CompanyProfileResponse after = CompanyProfileResponse.from(companyProfileRepository.save(profile));
        auditService.record("COMPANY_PROFILE", "1", "UPDATE_COMPANY_PROFILE", true, actorId, actorRole, before, after, null);
        return after;
    }

    // --- 3.2. System Configurations ---

    @Transactional(readOnly = true)
    public List<SystemConfigurationResponse> listConfigurations() {
        return configurationRepository.findAll(Sort.by("configKey")).stream()
                .map(cfg -> SystemConfigurationResponse.from(cfg, EDITABLE_CONFIG_KEYS.contains(cfg.getConfigKey())))
                .toList();
    }

    @Transactional
    public SystemConfigurationResponse updateConfiguration(String key, String rawValue, UUID actorId, String actorRole) {
        if (!EDITABLE_CONFIG_KEYS.contains(key)) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "CONFIG_NOT_EDITABLE",
                    "Tham số hệ thống '" + key + "' không được phép chỉnh sửa"
            );
        }

        SystemConfiguration cfg = configurationRepository.findById(key)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.NOT_FOUND,
                        "CONFIG_NOT_FOUND",
                        "Không tìm thấy tham số cấu hình: " + key
                ));

        String value = rawValue.trim();
        validateConfigValue(cfg.getDataType(), value);

        String beforeValue = cfg.getConfigValue();
        cfg.setConfigValue(value);
        cfg.setUpdatedBy(actorId);
        SystemConfiguration saved = configurationRepository.save(cfg);

        auditService.record("SYSTEM_CONFIG", key, "UPDATE_CONFIG", true, actorId, actorRole, beforeValue, value, null);
        return SystemConfigurationResponse.from(saved, true);
    }

    private void validateConfigValue(String dataType, String value) {
        switch (dataType) {
            case "INT" -> {
                try {
                    int parsed = Integer.parseInt(value);
                    if (parsed < 0) {
                        throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị số nguyên không được âm");
                    }
                } catch (NumberFormatException ex) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị phải là số nguyên hợp lệ");
                }
            }
            case "DECIMAL" -> {
                try {
                    BigDecimal parsed = new BigDecimal(value);
                    if (parsed.compareTo(BigDecimal.ZERO) < 0) {
                        throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị số không được âm");
                    }
                } catch (NumberFormatException ex) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị phải là số thập phân hợp lệ");
                }
            }
            case "BOOL" -> {
                if (!"true".equalsIgnoreCase(value) && !"false".equalsIgnoreCase(value)) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị boolean phải là true hoặc false");
                }
            }
            default -> {
                if (value.isBlank()) {
                    throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Giá trị cấu hình không được để trống");
                }
            }
        }
    }

    // --- 3.3. Tax Rates ---

    @Transactional(readOnly = true)
    public List<TaxRateResponse> listTaxRates(String query, Boolean active) {
        String q = query != null ? query.trim().toLowerCase() : "";
        return taxRateRepository.findAll(Sort.by("ratePercent")).stream()
                .filter(t -> active == null || t.isActive() == active)
                .filter(t -> q.isEmpty()
                        || t.getCode().toLowerCase().contains(q)
                        || t.getLabel().toLowerCase().contains(q))
                .map(TaxRateResponse::from)
                .toList();
    }

    @Transactional
    public TaxRateResponse createTaxRate(SaveTaxRateRequest req, UUID actorId, String actorRole) {
        String code = req.code().trim().toUpperCase();
        if (taxRateRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "TAX_RATE_ALREADY_EXISTS", "Mã thuế suất đã tồn tại: " + code);
        }
        validateEffectiveDates(req);

        TaxRate tr = new TaxRate();
        tr.setCode(code);
        applyTaxRateFields(tr, req);
        TaxRateResponse saved = TaxRateResponse.from(taxRateRepository.save(tr));
        auditService.record("TAX_RATE", code, "CREATE_TAX_RATE", true, actorId, actorRole, null, saved, null);
        return saved;
    }

    @Transactional
    public TaxRateResponse updateTaxRate(String code, SaveTaxRateRequest req, UUID actorId, String actorRole) {
        TaxRate tr = taxRateRepository.findById(code)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "TAX_RATE_NOT_FOUND", "Không tìm thấy mức thuế: " + code));
        validateEffectiveDates(req);

        TaxRateResponse before = TaxRateResponse.from(tr);
        applyTaxRateFields(tr, req);
        TaxRateResponse after = TaxRateResponse.from(taxRateRepository.save(tr));
        auditService.record("TAX_RATE", code, "UPDATE_TAX_RATE", true, actorId, actorRole, before, after, null);
        return after;
    }

    @Transactional
    public TaxRateResponse toggleTaxRate(String code, boolean active, UUID actorId, String actorRole) {
        TaxRate tr = taxRateRepository.findById(code)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "TAX_RATE_NOT_FOUND", "Không tìm thấy mức thuế: " + code));
        boolean prev = tr.isActive();
        tr.setActive(active);
        TaxRateResponse after = TaxRateResponse.from(taxRateRepository.save(tr));
        auditService.record("TAX_RATE", code, "TOGGLE_TAX_RATE", true, actorId, actorRole, prev, active, null);
        return after;
    }

    private void validateEffectiveDates(SaveTaxRateRequest req) {
        if (req.effectiveFrom() != null && req.effectiveTo() != null && req.effectiveTo().isBefore(req.effectiveFrom())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_DATE_RANGE",
                    "Ngày kết thúc hiệu lực không được nhỏ hơn ngày bắt đầu hiệu lực"
            );
        }
    }

    private void applyTaxRateFields(TaxRate tr, SaveTaxRateRequest req) {
        tr.setLabel(req.label().trim());
        tr.setRatePercent(req.taxable() ? req.ratePercent() : BigDecimal.ZERO);
        tr.setTaxable(req.taxable());
        tr.setEffectiveFrom(req.effectiveFrom());
        tr.setEffectiveTo(req.effectiveTo());
        tr.setActive(req.active());
    }

    // --- 3.4. Expense Categories ---

    @Transactional(readOnly = true)
    public List<ExpenseCategoryResponse> listExpenseCategories(String query, Boolean active) {
        String q = query != null ? query.trim().toLowerCase() : "";
        return expenseCategoryRepository.findAll(Sort.by("code")).stream()
                .filter(c -> active == null || c.isActive() == active)
                .filter(c -> q.isEmpty()
                        || c.getCode().toLowerCase().contains(q)
                        || c.getName().toLowerCase().contains(q))
                .map(ExpenseCategoryResponse::from)
                .toList();
    }

    @Transactional
    public ExpenseCategoryResponse createExpenseCategory(SaveExpenseCategoryRequest req, UUID actorId, String actorRole) {
        String code = req.code().trim().toUpperCase();
        if (expenseCategoryRepository.existsByCodeIgnoreCase(code)) {
            throw new BusinessException(HttpStatus.CONFLICT, "CATEGORY_CODE_EXISTS", "Mã loại chi phí đã tồn tại: " + code);
        }
        ExpenseCategory cat = new ExpenseCategory();
        cat.setCode(code);
        cat.setName(req.name().trim());
        cat.setDescription(trimOrNull(req.description()));
        cat.setActive(true);
        ExpenseCategoryResponse saved = ExpenseCategoryResponse.from(expenseCategoryRepository.save(cat));
        auditService.record("EXPENSE_CATEGORY", saved.id().toString(), "CREATE_EXPENSE_CATEGORY", false, actorId, actorRole, null, saved, null);
        return saved;
    }

    @Transactional
    public ExpenseCategoryResponse updateExpenseCategory(UUID id, SaveExpenseCategoryRequest req, UUID actorId, String actorRole) {
        ExpenseCategory cat = expenseCategoryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục chi phí"));
        String code = req.code().trim().toUpperCase();
        if (expenseCategoryRepository.existsByCodeIgnoreCaseAndIdNot(code, id)) {
            throw new BusinessException(HttpStatus.CONFLICT, "CATEGORY_CODE_EXISTS", "Mã loại chi phí đã tồn tại: " + code);
        }
        ExpenseCategoryResponse before = ExpenseCategoryResponse.from(cat);
        cat.setCode(code);
        cat.setName(req.name().trim());
        cat.setDescription(trimOrNull(req.description()));
        ExpenseCategoryResponse after = ExpenseCategoryResponse.from(expenseCategoryRepository.save(cat));
        auditService.record("EXPENSE_CATEGORY", id.toString(), "UPDATE_EXPENSE_CATEGORY", false, actorId, actorRole, before, after, null);
        return after;
    }

    @Transactional
    public ExpenseCategoryResponse toggleExpenseCategory(UUID id, boolean active, UUID actorId, String actorRole) {
        ExpenseCategory cat = expenseCategoryRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục chi phí"));
        boolean prev = cat.isActive();
        cat.setActive(active);
        ExpenseCategoryResponse after = ExpenseCategoryResponse.from(expenseCategoryRepository.save(cat));
        auditService.record("EXPENSE_CATEGORY", id.toString(), "TOGGLE_EXPENSE_CATEGORY", false, actorId, actorRole, prev, active, null);
        return after;
    }

    private String trimOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        return val.trim();
    }
}
