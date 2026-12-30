package com.aims.config;

import com.aims.modules.supplier.entity.BankVerificationStatus;
import com.aims.modules.supplier.entity.Supplier;
import com.aims.modules.supplier.entity.SupplierBankAccount;
import com.aims.modules.supplier.entity.SupplierStatus;
import com.aims.modules.supplier.entity.SupplierType;
import com.aims.modules.supplier.repository.SupplierBankAccountRepository;
import com.aims.modules.supplier.repository.SupplierRepository;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@Profile("dev")
public class DevDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private final UserRepository userRepository;
    private final SupplierRepository supplierRepository;
    private final SupplierBankAccountRepository bankAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final String defaultDevPassword;

    public DevDataSeeder(
            UserRepository userRepository,
            SupplierRepository supplierRepository,
            SupplierBankAccountRepository bankAccountRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.seed.dev-password:ChangeMe@123}") String defaultDevPassword
    ) {
        this.userRepository = userRepository;
        this.supplierRepository = supplierRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.defaultDevPassword = defaultDevPassword;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() == 0) {
            seedUser("admin@aims.local", "Quản trị hệ thống (Dev)", "Phòng CNTT", UserRole.ADMIN);
            seedUser("accountant@aims.local", "Kế toán viên (Dev)", "Phòng Tài chính - Kế toán", UserRole.ACCOUNTANT);
            seedUser("manager@aims.local", "Quản lý duyệt chi (Dev)", "Ban Giám đốc", UserRole.MANAGER);
            log.info("Seeded 3 synthetic development accounts (@aims.local) with BCrypt password hashing");
        }

        if (supplierRepository.count() == 0) {
            User accountant = userRepository.findByEmailIgnoreCase("accountant@aims.local").orElse(null);
            User manager = userRepository.findByEmailIgnoreCase("manager@aims.local").orElse(null);
            if (accountant != null && manager != null) {
                seedDemoSuppliers(accountant, manager);
            }
        }
    }

    private void seedUser(String email, String fullName, String department, UserRole role) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(defaultDevPassword));
        user.setFullName(fullName);
        user.setDepartment(department);
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);
    }

    private void seedDemoSuppliers(User accountant, User manager) {
        Supplier sup1 = new Supplier();
        sup1.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        sup1.setTaxCode("0100000001");
        sup1.setNormalizedTaxCode("0100000001");
        sup1.setName("[Demo] Công ty TNHH Vận tải Mẫu AIMS");
        sup1.setAddress("Số 01 Đường Mẫu, Quận 1, TP. Hồ Chí Minh");
        sup1.setContactName("Người liên hệ Demo 1");
        sup1.setContactPhone("028 0000 0001");
        sup1.setContactEmail("supplier1@demo.local");
        sup1.setDefaultPaymentTermsDays(30);
        sup1.setStatus(SupplierStatus.ACTIVE);
        sup1.setCreatedBy(accountant.getId());
        sup1 = supplierRepository.save(sup1);

        SupplierBankAccount ba1 = new SupplierBankAccount();
        ba1.setSupplier(sup1);
        ba1.setBankName("Ngân hàng Mẫu A");
        ba1.setBranchName("Chi nhánh Demo");
        ba1.setAccountNumber("0000000000001");
        ba1.setAccountHolder("CONG TY TNHH VAN TAI MAU AIMS");
        ba1.setDefaultAccount(true);
        ba1.setVerificationStatus(BankVerificationStatus.VERIFIED);
        ba1.setCreatedBy(accountant.getId());
        ba1.setVerifiedBy(manager.getId());
        ba1.setVerifiedAt(Instant.now());
        bankAccountRepository.save(ba1);

        SupplierBankAccount ba2 = new SupplierBankAccount();
        ba2.setSupplier(sup1);
        ba2.setBankName("Ngân hàng Mẫu B");
        ba2.setBranchName("Chi nhánh Demo 2");
        ba2.setAccountNumber("0000000000002");
        ba2.setAccountHolder("CONG TY TNHH VAN TAI MAU AIMS");
        ba2.setDefaultAccount(false);
        ba2.setVerificationStatus(BankVerificationStatus.PENDING_VERIFICATION);
        ba2.setCreatedBy(accountant.getId());
        bankAccountRepository.save(ba2);

        Supplier sup2 = new Supplier();
        sup2.setSupplierType(SupplierType.DOMESTIC_ENTERPRISE);
        sup2.setTaxCode("0100000002");
        sup2.setNormalizedTaxCode("0100000002");
        sup2.setName("[Demo] Công ty CP Dịch vụ CNTT Mẫu");
        sup2.setAddress("Số 02 Đường Mẫu, Quận Cầu Giấy, Hà Nội");
        sup2.setContactName("Người liên hệ Demo 2");
        sup2.setContactPhone("024 0000 0002");
        sup2.setContactEmail("supplier2@demo.local");
        sup2.setDefaultPaymentTermsDays(15);
        sup2.setStatus(SupplierStatus.ACTIVE);
        sup2.setCreatedBy(accountant.getId());
        supplierRepository.save(sup2);

        log.info("Seeded 2 synthetic [Demo] suppliers with sample bank accounts (no real business data)");
    }
}
