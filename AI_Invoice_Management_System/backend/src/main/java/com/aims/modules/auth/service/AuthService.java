package com.aims.modules.auth.service;

import com.aims.common.exception.BusinessException;
import com.aims.common.security.JwtService;
import com.aims.modules.auth.dto.AuthResponse;
import com.aims.modules.auth.dto.LoginRequest;
import com.aims.modules.auth.entity.RefreshToken;
import com.aims.modules.auth.repository.RefreshTokenRepository;
import com.aims.modules.user.dto.UserResponse;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
public class AuthService {

    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final long LOCK_DURATION_MINUTES = 15;

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse login(LoginRequest request, String ipAddress, String userAgent) {
        String normalizedEmail = request.email().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNAUTHORIZED,
                        "INVALID_CREDENTIALS",
                        "Email hoặc mật khẩu không chính xác"
                ));

        if (user.getStatus() == UserStatus.DEACTIVATED) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_DEACTIVATED", "Tài khoản đã bị vô hiệu hóa");
        }

        if (user.getStatus() == UserStatus.LOCKED) {
            throw new BusinessException(HttpStatus.LOCKED, "ACCOUNT_LOCKED", "Tài khoản đang bị khóa. Vui lòng liên hệ quản trị viên");
        }

        Instant now = Instant.now();
        if (user.getLockedUntil() != null && now.isBefore(user.getLockedUntil())) {
            throw new BusinessException(
                    HttpStatus.LOCKED,
                    "ACCOUNT_TEMPORARILY_LOCKED",
                    "Tài khoản đang bị khóa tạm thời do đăng nhập sai nhiều lần. Vui lòng thử lại sau 15 phút"
            );
        }

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= MAX_FAILED_ATTEMPTS) {
                user.setLockedUntil(now.plus(LOCK_DURATION_MINUTES, ChronoUnit.MINUTES));
            }
            userRepository.save(user);
            throw new BusinessException(
                    HttpStatus.UNAUTHORIZED,
                    "INVALID_CREDENTIALS",
                    "Email hoặc mật khẩu không chính xác"
            );
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        user.setLastLoginAt(now);
        userRepository.save(user);

        return issueTokens(user, ipAddress, userAgent);
    }

    @Transactional
    public AuthResponse refresh(String rawRefreshToken, String ipAddress, String userAgent) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "MISSING_REFRESH_TOKEN", "Thiếu refresh token");
        }

        String tokenHash = jwtService.sha256Hex(rawRefreshToken.trim());
        RefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNAUTHORIZED,
                        "INVALID_REFRESH_TOKEN",
                        "Refresh token không hợp lệ"
                ));

        if (stored.isRevoked() || stored.isExpired()) {
            throw new BusinessException(
                    HttpStatus.UNAUTHORIZED,
                    "REFRESH_TOKEN_EXPIRED_OR_REVOKED",
                    "Refresh token đã hết hạn hoặc bị thu hồi"
            );
        }

        User user = stored.getUser();
        if (user.getStatus() != UserStatus.ACTIVE) {
            stored.setRevokedAt(Instant.now());
            refreshTokenRepository.save(stored);
            throw new BusinessException(HttpStatus.FORBIDDEN, "ACCOUNT_INACTIVE", "Tài khoản không ở trạng thái hoạt động");
        }

        // Token rotation: revoke old token and issue new pair
        stored.setRevokedAt(Instant.now());
        refreshTokenRepository.save(stored);

        return issueTokens(user, ipAddress, userAgent);
    }

    @Transactional
    public void logout(UUID userId, String rawRefreshToken) {
        Instant now = Instant.now();
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            String tokenHash = jwtService.sha256Hex(rawRefreshToken.trim());
            refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(rt -> {
                if (rt.getUser().getId().equals(userId) && !rt.isRevoked()) {
                    rt.setRevokedAt(now);
                    refreshTokenRepository.save(rt);
                }
            });
        } else {
            refreshTokenRepository.revokeAllActiveByUserId(userId, now);
        }
    }

    private AuthResponse issueTokens(User user, String ipAddress, String userAgent) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = jwtService.generateOpaqueRefreshToken();

        RefreshToken entity = new RefreshToken();
        entity.setUser(user);
        entity.setTokenHash(jwtService.sha256Hex(rawRefreshToken));
        entity.setExpiresAt(jwtService.computeRefreshTokenExpiry());
        entity.setIpAddress(ipAddress);
        entity.setUserAgent(userAgent);
        refreshTokenRepository.save(entity);

        return new AuthResponse(
                "Bearer",
                accessToken,
                jwtService.getAccessTokenExpirationSeconds(),
                rawRefreshToken,
                UserResponse.from(user)
        );
    }
}
