package com.aims.modules.notification.service;

import com.aims.common.exception.BusinessException;
import com.aims.modules.notification.dto.NotificationDtos.NotificationResponse;
import com.aims.modules.notification.dto.NotificationDtos.UnreadCountResponse;
import com.aims.modules.notification.entity.Notification;
import com.aims.modules.notification.repository.NotificationRepository;
import com.aims.modules.supplier.dto.SupplierDtos.PageResponse;
import com.aims.modules.user.entity.User;
import com.aims.modules.user.entity.UserRole;
import com.aims.modules.user.entity.UserStatus;
import com.aims.modules.user.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository notificationRepository, UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void notifyUser(
            UUID recipientUserId,
            String eventType,
            String title,
            String body,
            String targetEntityType,
            UUID targetEntityId
    ) {
        if (recipientUserId == null) return;
        Notification n = new Notification();
        n.setRecipientUserId(recipientUserId);
        n.setEventType(eventType);
        n.setTitle(title);
        n.setBody(body);
        n.setTargetEntityType(targetEntityType);
        n.setTargetEntityId(targetEntityId);
        n.setRead(false);
        notificationRepository.save(n);
    }

    @Transactional
    public void notifyUserOncePerDay(
            UUID recipientUserId,
            String eventType,
            String title,
            String body,
            String targetEntityType,
            UUID targetEntityId
    ) {
        if (recipientUserId == null || targetEntityId == null) return;
        Instant dayStart = LocalDate.now(ZoneOffset.UTC).atStartOfDay().toInstant(ZoneOffset.UTC);
        if (notificationRepository.existsByRecipientUserIdAndEventTypeAndTargetEntityIdAndCreatedAtGreaterThanEqual(
                recipientUserId, eventType, targetEntityId, dayStart
        )) {
            return;
        }
        notifyUser(recipientUserId, eventType, title, body, targetEntityType, targetEntityId);
    }

    @Transactional
    public void notifyRole(
            UserRole role,
            UUID excludeUserId,
            String eventType,
            String title,
            String body,
            String targetEntityType,
            UUID targetEntityId
    ) {
        List<User> recipients = userRepository.findAll().stream()
                .filter(u -> u.getRole() == role && u.getStatus() == UserStatus.ACTIVE)
                .filter(u -> excludeUserId == null || !u.getId().equals(excludeUserId))
                .toList();
        for (User u : recipients) {
            notifyUser(u.getId(), eventType, title, body, targetEntityType, targetEntityId);
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> listForUser(UUID userId, boolean unreadOnly, Pageable pageable) {
        Page<Notification> page = unreadOnly
                ? notificationRepository.findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc(userId, pageable)
                : notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc(userId, pageable);
        List<NotificationResponse> items = page.getContent().stream()
                .map(NotificationResponse::from)
                .toList();
        return new PageResponse<>(items, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadCount(UUID userId) {
        return new UnreadCountResponse(notificationRepository.countByRecipientUserIdAndReadFalse(userId));
    }

    @Transactional
    public NotificationResponse markAsRead(UUID notificationId, UUID currentUserId) {
        Notification n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "NOTIFICATION_NOT_FOUND", "Không tìm thấy thông báo"));
        if (!n.getRecipientUserId().equals(currentUserId)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "NOTIFICATION_FORBIDDEN", "Bạn không có quyền truy cập thông báo của người dùng khác");
        }
        if (!n.isRead()) {
            n.setRead(true);
            n.setReadAt(Instant.now());
            n = notificationRepository.saveAndFlush(n);
        }
        return NotificationResponse.from(n);
    }

    @Transactional
    public int markAllAsRead(UUID currentUserId) {
        return notificationRepository.markAllReadForUser(currentUserId, Instant.now());
    }
}
