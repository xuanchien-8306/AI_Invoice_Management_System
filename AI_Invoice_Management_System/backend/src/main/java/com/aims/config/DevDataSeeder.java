package com.aims.config;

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

@Component
@Profile("dev")
public class DevDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String defaultDevPassword;

    public DevDataSeeder(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.seed.dev-password:ChangeMe@123}") String defaultDevPassword
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.defaultDevPassword = defaultDevPassword;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return;
        }
        seedUser("admin@aims.local", "Quản trị hệ thống (Dev)", "Phòng CNTT", UserRole.ADMIN);
        seedUser("accountant@aims.local", "Kế toán viên (Dev)", "Phòng Tài chính - Kế toán", UserRole.ACCOUNTANT);
        seedUser("manager@aims.local", "Quản lý duyệt chi (Dev)", "Ban Giám đốc", UserRole.MANAGER);
        log.info("Seeded 3 synthetic development accounts (@aims.local) with BCrypt password hashing");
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
}
