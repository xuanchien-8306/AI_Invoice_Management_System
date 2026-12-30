package com.aims.modules.auth.dto;

import com.aims.modules.user.dto.UserResponse;

public record AuthResponse(
        String tokenType,
        String accessToken,
        long expiresInSeconds,
        String refreshToken,
        UserResponse user
) {
}
