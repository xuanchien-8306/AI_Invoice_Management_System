package com.aims.modules.notification.dto;

import com.aims.modules.notification.entity.Notification;

import java.time.Instant;
import java.util.UUID;

public final class NotificationDtos {

    private NotificationDtos() {
    }

    public record UnreadCountResponse(long unreadCount) {
    }

    public record NotificationResponse(
            UUID id,
            String eventType,
            String title,
            String body,
            String targetEntityType,
            UUID targetEntityId,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {
        public static NotificationResponse from(Notification n) {
            return new NotificationResponse(
                    n.getId(),
                    n.getEventType(),
                    n.getTitle(),
                    n.getBody(),
                    n.getTargetEntityType(),
                    n.getTargetEntityId(),
                    n.isRead(),
                    n.getReadAt(),
                    n.getCreatedAt()
            );
        }
    }
}
