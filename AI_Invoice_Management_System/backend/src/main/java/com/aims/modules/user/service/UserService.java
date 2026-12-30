package com.aims.modules.user.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.auth.repository.RefreshTokenRepository;
import com.aims.modules.user.dto.CreateUserRequest;
import com.aims.modules.user.dto.UpdateUserRequest;
import com.aims.modules.user.dto.UserResponse;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public UserResponse getById(UUID id) {
        User user = findUserOrThrow(id);
        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listAll() {
        return userRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"))
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new BusinessException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email đã tồn tại trong hệ thống");
        }

        User user = new User();
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setDepartment(request.department() != null ? request.department().trim() : null);
        user.setRole(request.role());
        user.setStatus(UserStatus.ACTIVE);

        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateUser(UUID id, UpdateUserRequest request, UUID actorId) {
        User user = findUserOrThrow(id);
        if (user.getRole() == UserRole.ADMIN
                && request.role() != UserRole.ADMIN
                && user.getStatus() == UserStatus.ACTIVE
                && userRepository.countByRoleAndStatus(UserRole.ADMIN, UserStatus.ACTIVE) <= 1) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "LAST_ADMIN_PROTECTED",
                    "Không thể hạ quyền tài khoản Quản trị hệ thống (ADMIN) đang hoạt động duy nhất"
            );
        }

        user.setFullName(request.fullName().trim());
        user.setPhone(request.phone() != null ? request.phone().trim() : null);
        user.setDepartment(request.department() != null ? request.department().trim() : null);
        user.setRole(request.role());
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateUserStatus(UUID id, UserStatus newStatus, UUID actorId) {
        User user = findUserOrThrow(id);

        if (user.getId().equals(actorId) && newStatus != UserStatus.ACTIVE) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "CANNOT_LOCK_SELF",
                    "Không thể tự khóa hoặc vô hiệu hóa tài khoản đang đăng nhập của chính mình"
            );
        }

        if (user.getRole() == UserRole.ADMIN
                && user.getStatus() == UserStatus.ACTIVE
                && newStatus != UserStatus.ACTIVE
                && userRepository.countByRoleAndStatus(UserRole.ADMIN, UserStatus.ACTIVE) <= 1) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "LAST_ADMIN_PROTECTED",
                    "Không thể khóa tài khoản ADMIN đang hoạt động duy nhất"
            );
        }

        user.setStatus(newStatus);
        if (newStatus == UserStatus.ACTIVE) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
        } else {
            refreshTokenRepository.revokeAllActiveByUserId(user.getId(), Instant.now());
        }

        return UserResponse.from(userRepository.save(user));
    }

    private User findUserOrThrow(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Không tìm thấy người dùng"));
    }
}
