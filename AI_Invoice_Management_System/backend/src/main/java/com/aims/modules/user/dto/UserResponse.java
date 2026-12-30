package com.aims.modules.user.dto;

import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;

import java.time.Instant;
import java.util.UUID;

public record UserResponse(
        UUID id,
        String email,
        String fullName,
        String phone,
        String department,
        UserRole role,
        UserStatus status,
        boolean mustChangePassword,
        Instant lastLoginAt,
        Instant createdAt
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getPhone(),
                user.getDepartment(),
                user.getRole(),
                user.getStatus(),
                user.isMustChangePassword(),
                user.getLastLoginAt(),
                user.getCreatedAt()
        );
    }
}
