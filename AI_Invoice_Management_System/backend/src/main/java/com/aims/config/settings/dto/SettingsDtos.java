package com.aims.config.settings.dto;

import com.aims.config.settings.entity.CompanyProfile;
import com.aims.config.settings.entity.ExpenseCategory;
import com.aims.config.settings.entity.SystemConfiguration;
import com.aims.config.settings.entity.TaxRate;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class SettingsDtos {

    private SettingsDtos() {
    }

    public record CompanyProfileResponse(
            String legalName,
            String taxCode,
            String address,
            String contactEmail,
            String contactPhone,
            String primaryBankName,
            String primaryBankAccount,
            Short fiscalYearStartMonth,
            Instant updatedAt
    ) {
        public static CompanyProfileResponse from(CompanyProfile cp) {
            return new CompanyProfileResponse(
                    cp.getLegalName(),
                    cp.getTaxCode(),
                    cp.getAddress(),
                    cp.getContactEmail(),
                    cp.getContactPhone(),
                    cp.getPrimaryBankName(),
                    cp.getPrimaryBankAccount(),
                    cp.getFiscalYearStartMonth(),
                    cp.getUpdatedAt()
            );
        }
    }

    public record UpdateCompanyProfileRequest(
            @NotBlank(message = "Tên pháp lý doanh nghiệp không được để trống")
            @Size(max = 255, message = "Tên doanh nghiệp tối đa 255 ký tự")
            String legalName,

            @NotBlank(message = "Mã số thuế doanh nghiệp không được để trống")
            @Size(max = 20, message = "Mã số thuế tối đa 20 ký tự")
            String taxCode,

            String address,

            @Email(message = "Email liên hệ không đúng định dạng")
            @Size(max = 150, message = "Email tối đa 150 ký tự")
            String contactEmail,

            @Size(max = 30, message = "Số điện thoại tối đa 30 ký tự")
            String contactPhone,

            @Size(max = 150, message = "Tên ngân hàng tối đa 150 ký tự")
            String primaryBankName,

            @Size(max = 50, message = "Số tài khoản tối đa 50 ký tự")
            String primaryBankAccount,

            @NotNull(message = "Tháng bắt đầu năm tài chính không được để trống")
            @Min(value = 1, message = "Tháng phải từ 1 đến 12")
            @Max(value = 12, message = "Tháng phải từ 1 đến 12")
            Short fiscalYearStartMonth
    ) {
    }

    public record SystemConfigurationResponse(
            String configKey,
            String configValue,
            String dataType,
            String description,
            boolean editable,
            Instant updatedAt
    ) {
        public static SystemConfigurationResponse from(SystemConfiguration cfg, boolean editable) {
            return new SystemConfigurationResponse(
                    cfg.getConfigKey(),
                    cfg.getConfigValue(),
                    cfg.getDataType(),
                    cfg.getDescription(),
                    editable,
                    cfg.getUpdatedAt()
            );
        }
    }

    public record UpdateConfigurationRequest(
            @NotBlank(message = "Giá trị cấu hình không được để trống")
            String configValue
    ) {
    }

    public record TaxRateResponse(
            String code,
            String label,
            BigDecimal ratePercent,
            boolean taxable,
            LocalDate effectiveFrom,
            LocalDate effectiveTo,
            boolean active
    ) {
        public static TaxRateResponse from(TaxRate tr) {
            return new TaxRateResponse(
                    tr.getCode(),
                    tr.getLabel(),
                    tr.getRatePercent(),
                    tr.isTaxable(),
                    tr.getEffectiveFrom(),
                    tr.getEffectiveTo(),
                    tr.isActive()
            );
        }
    }

    public record SaveTaxRateRequest(
            @NotBlank(message = "Mã thuế suất không được để trống")
            @Size(max = 20, message = "Mã thuế suất tối đa 20 ký tự")
            String code,

            @NotBlank(message = "Tên mức thuế không được để trống")
            @Size(max = 100, message = "Tên mức thuế tối đa 100 ký tự")
            String label,

            @NotNull(message = "Tỷ lệ thuế không được để trống")
            @DecimalMin(value = "0.00", message = "Tỷ lệ thuế không được âm")
            @DecimalMax(value = "100.00", message = "Tỷ lệ thuế không vượt quá 100%")
            BigDecimal ratePercent,

            boolean taxable,
            LocalDate effectiveFrom,
            LocalDate effectiveTo,
            boolean active
    ) {
    }

    public record ExpenseCategoryResponse(
            UUID id,
            String code,
            String name,
            String description,
            boolean active,
            Instant createdAt
    ) {
        public static ExpenseCategoryResponse from(ExpenseCategory cat) {
            return new ExpenseCategoryResponse(
                    cat.getId(),
                    cat.getCode(),
                    cat.getName(),
                    cat.getDescription(),
                    cat.isActive(),
                    cat.getCreatedAt()
            );
        }
    }

    public record SaveExpenseCategoryRequest(
            @NotBlank(message = "Mã loại chi phí không được để trống")
            @Size(max = 30, message = "Mã loại chi phí tối đa 30 ký tự")
            String code,

            @NotBlank(message = "Tên loại chi phí không được để trống")
            @Size(max = 150, message = "Tên loại chi phí tối đa 150 ký tự")
            String name,

            String description
    ) {
    }

    public record ToggleActiveRequest(boolean active) {
    }
}
