package com.aims.config.settings;

import com.aims.common.exception.BusinessException;
import com.aims.config.settings.dto.SettingsDtos.SaveTaxRateRequest;
import com.aims.config.settings.dto.SettingsDtos.UpdateCompanyProfileRequest;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.repository.CompanyProfileRepository;
import com.aims.config.settings.repository.ExpenseCategoryRepository;
import com.aims.config.settings.repository.SystemConfigurationRepository;
import com.aims.config.settings.repository.TaxRateRepository;
import com.aims.config.settings.service.SettingsService;
import com.aims.modules.audit.service.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SettingsServiceUnitTest {

    @Mock
    private CompanyProfileRepository companyProfileRepository;
    @Mock
    private SystemConfigurationRepository configurationRepository;
    @Mock
    private TaxRateRepository taxRateRepository;
    @Mock
    private ExpenseCategoryRepository expenseCategoryRepository;
    @Mock
    private AuditService auditService;

    private SettingsService settingsService;

    @BeforeEach
    void setUp() {
        settingsService = new SettingsService(
                companyProfileRepository,
                configurationRepository,
                taxRateRepository,
                expenseCategoryRepository,
                auditService
        );
    }

    @Test
    void updateCompanyProfile_withInvalidTaxCode_shouldThrowBadRequest() {
        UpdateCompanyProfileRequest req = new UpdateCompanyProfileRequest(
                "Công ty Mẫu",
                "12345",
                "Địa chỉ mẫu",
                "info@demo.local",
                "0280000000",
                "Bank A",
                "000111222",
                (short) 1
        );

        assertThatThrownBy(() -> settingsService.updateCompanyProfile(req, UUID.randomUUID(), "ADMIN"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(be.getErrorCode()).isEqualTo("INVALID_TAX_CODE");
                });
    }

    @Test
    void updateConfiguration_nonEditableKey_shouldThrowForbidden() {
        assertThatThrownBy(() -> settingsService.updateConfiguration("internal_secret_key", "123", UUID.randomUUID(), "ADMIN"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(be.getErrorCode()).isEqualTo("CONFIG_NOT_EDITABLE");
                });
    }

    @Test
    void updateConfiguration_negativeInteger_shouldThrowBadRequest() {
        SystemConfiguration cfg = new SystemConfiguration();
        cfg.setConfigKey("rounding_tolerance_vnd");
        cfg.setConfigValue("5");
        cfg.setDataType("INT");
        when(configurationRepository.findById("rounding_tolerance_vnd")).thenReturn(Optional.of(cfg));

        assertThatThrownBy(() -> settingsService.updateConfiguration("rounding_tolerance_vnd", "-10", UUID.randomUUID(), "ADMIN"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode()).isEqualTo("INVALID_CONFIG_VALUE"));
    }

    @Test
    void createTaxRate_effectiveToBeforeEffectiveFrom_shouldThrowBadRequest() {
        when(taxRateRepository.existsByCodeIgnoreCase("VAT_SPECIAL")).thenReturn(false);
        SaveTaxRateRequest req = new SaveTaxRateRequest(
                "VAT_SPECIAL",
                "Thuế đặc biệt",
                new BigDecimal("8.00"),
                true,
                LocalDate.of(2026, 12, 31),
                LocalDate.of(2026, 1, 1),
                true
        );

        assertThatThrownBy(() -> settingsService.createTaxRate(req, UUID.randomUUID(), "ADMIN"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode()).isEqualTo("INVALID_DATE_RANGE"));
    }
}
