package com.aims.modules.supplier;

import com.aims.common.exception.BusinessException;
import com.aims.modules.audit.service.AuditService;
import com.aims.modules.supplier.dto.SupplierDtos.SaveSupplierRequest;
import com.aims.modules.supplier.dto.SupplierDtos.UpdateSupplierStatusRequest;
import com.aims.modules.supplier.dto.SupplierDtos.VerifyBankAccountRequest;
import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.supplier.service.SupplierService;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SupplierServiceUnitTest {

    @Mock
    private SupplierRepository supplierRepository;
    @Mock
    private SupplierBankAccountRepository bankAccountRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditService auditService;

    private SupplierService supplierService;

    @BeforeEach
    void setUp() {
        supplierService = new SupplierService(supplierRepository, bankAccountRepository, userRepository, auditService);
    }

    @Test
    void createDomesticSupplier_missingTaxCode_shouldThrowBadRequest() {
        SaveSupplierRequest req = new SaveSupplierRequest(
                SupplierType.DOMESTIC_ENTERPRISE,
                "",
                "NCC Thiếu MST",
                null, null, null, null,
                30
        );

        assertThatThrownBy(() -> supplierService.createSupplier(req, UUID.randomUUID(), "ACCOUNTANT"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getErrorCode()).isEqualTo("TAX_CODE_REQUIRED"));
    }

    @Test
    void createSupplier_duplicateTaxCode_shouldThrowConflict() {
        when(supplierRepository.existsByNormalizedTaxCode("0100000099")).thenReturn(true);
        SaveSupplierRequest req = new SaveSupplierRequest(
                SupplierType.DOMESTIC_ENTERPRISE,
                " 0100000099 ",
                "NCC Trùng MST",
                null, null, null, null,
                30
        );

        assertThatThrownBy(() -> supplierService.createSupplier(req, UUID.randomUUID(), "ACCOUNTANT"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(be.getErrorCode()).isEqualTo("TAX_CODE_ALREADY_EXISTS");
                });
    }

    @Test
    void verifyBankAccount_sameCreatorAndVerifier_shouldThrowSoDViolation() {
        UUID sameUserId = UUID.randomUUID();
        UUID bankId = UUID.randomUUID();
        SupplierBankAccount account = new SupplierBankAccount();
        account.setCreatedBy(sameUserId);
        account.setVerificationStatus(BankVerificationStatus.PENDING_VERIFICATION);
        when(bankAccountRepository.findById(bankId)).thenReturn(Optional.of(account));

        assertThatThrownBy(() -> supplierService.verifyBankAccount(
                bankId,
                new VerifyBankAccountRequest(BankVerificationStatus.VERIFIED, null),
                sameUserId,
                "MANAGER"
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(be.getErrorCode()).isEqualTo("SOD_VIOLATION");
                });
    }

    @Test
    void updateSupplierStatus_accountantTryingToBlacklist_shouldThrowForbidden() {
        UUID supplierId = UUID.randomUUID();
        Supplier supplier = new Supplier();
        supplier.setStatus(SupplierStatus.ACTIVE);
        when(supplierRepository.findById(supplierId)).thenReturn(Optional.of(supplier));

        assertThatThrownBy(() -> supplierService.updateSupplierStatus(
                supplierId,
                new UpdateSupplierStatusRequest(SupplierStatus.BLACKLISTED, "Lý do vi phạm hợp đồng nghiêm trọng"),
                UUID.randomUUID(),
                UserRole.ACCOUNTANT
        ))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                    assertThat(be.getErrorCode()).isEqualTo("MANAGER_ROLE_REQUIRED");
                });
    }
}
