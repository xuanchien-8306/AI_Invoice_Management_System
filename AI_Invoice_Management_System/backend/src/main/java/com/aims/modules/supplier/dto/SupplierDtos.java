package com.aims.modules.supplier.dto;

import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class SupplierDtos {

    private SupplierDtos() {
    }

    public record PageResponse<T>(
            List<T> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
    }

    public record BankAccountResponse(
            UUID id,
            UUID supplierId,
            String bankName,
            String branchName,
            String accountNumber,
            String accountHolder,
            boolean defaultAccount,
            BankVerificationStatus verificationStatus,
            String rejectionReason,
            UUID createdBy,
            String createdByName,
            UUID verifiedBy,
            String verifiedByName,
            Instant verifiedAt,
            Instant createdAt
    ) {
        public static BankAccountResponse from(SupplierBankAccount ba, String createdByName, String verifiedByName) {
            return new BankAccountResponse(
                    ba.getId(),
                    ba.getSupplier().getId(),
                    ba.getBankName(),
                    ba.getBranchName(),
                    ba.getAccountNumber(),
                    ba.getAccountHolder(),
                    ba.isDefaultAccount(),
                    ba.getVerificationStatus(),
                    ba.getRejectionReason(),
                    ba.getCreatedBy(),
                    createdByName,
                    ba.getVerifiedBy(),
                    verifiedByName,
                    ba.getVerifiedAt(),
                    ba.getCreatedAt()
            );
        }
    }

    public record SupplierSummaryResponse(
            UUID id,
            SupplierType supplierType,
            String taxCode,
            String name,
            String address,
            String contactName,
            String contactPhone,
            String contactEmail,
            int defaultPaymentTermsDays,
            SupplierStatus status,
            String statusReason,
            long verifiedBankCount,
            long pendingBankCount,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static SupplierSummaryResponse from(Supplier s, long verifiedBankCount, long pendingBankCount) {
            return new SupplierSummaryResponse(
                    s.getId(),
                    s.getSupplierType(),
                    s.getTaxCode(),
                    s.getName(),
                    s.getAddress(),
                    s.getContactName(),
                    s.getContactPhone(),
                    s.getContactEmail(),
                    s.getDefaultPaymentTermsDays(),
                    s.getStatus(),
                    s.getStatusReason(),
                    verifiedBankCount,
                    pendingBankCount,
                    s.getCreatedAt(),
                    s.getUpdatedAt()
            );
        }
    }

    public record SupplierDetailResponse(
            UUID id,
            SupplierType supplierType,
            String taxCode,
            String name,
            String address,
            String contactName,
            String contactPhone,
            String contactEmail,
            int defaultPaymentTermsDays,
            SupplierStatus status,
            String statusReason,
            List<BankAccountResponse> bankAccounts,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record SaveSupplierRequest(
            @NotNull(message = "Loại nhà cung cấp không được để trống")
            SupplierType supplierType,

            @Size(max = 20, message = "Mã số thuế tối đa 20 ký tự")
            String taxCode,

            @NotBlank(message = "Tên nhà cung cấp không được để trống")
            @Size(max = 255, message = "Tên nhà cung cấp tối đa 255 ký tự")
            String name,

            String address,

            @Size(max = 150, message = "Tên người liên hệ tối đa 150 ký tự")
            String contactName,

            @Size(max = 30, message = "Số điện thoại tối đa 30 ký tự")
            String contactPhone,

            @Email(message = "Email không đúng định dạng")
            @Size(max = 150, message = "Email tối đa 150 ký tự")
            String contactEmail,

            @NotNull(message = "Hạn thanh toán mặc định không được để trống")
            @Min(value = 0, message = "Hạn thanh toán không được âm")
            @Max(value = 365, message = "Hạn thanh toán tối đa 365 ngày")
            Integer defaultPaymentTermsDays
    ) {
    }

    public record UpdateSupplierStatusRequest(
            @NotNull(message = "Trạng thái không được để trống")
            SupplierStatus status,

            String reason
    ) {
    }

    public record SaveBankAccountRequest(
            @NotBlank(message = "Tên ngân hàng không được để trống")
            @Size(max = 150, message = "Tên ngân hàng tối đa 150 ký tự")
            String bankName,

            @Size(max = 150, message = "Chi nhánh tối đa 150 ký tự")
            String branchName,

            @NotBlank(message = "Số tài khoản không được để trống")
            @Size(max = 50, message = "Số tài khoản tối đa 50 ký tự")
            String accountNumber,

            @NotBlank(message = "Tên chủ tài khoản không được để trống")
            @Size(max = 200, message = "Tên chủ tài khoản tối đa 200 ký tự")
            String accountHolder,

            boolean defaultAccount
    ) {
    }

    public record VerifyBankAccountRequest(
            @NotNull(message = "Trạng thái xác minh không được để trống")
            BankVerificationStatus status,

            String reason
    ) {
    }
}
