package com.aims.modules.notification.repository;

import com.aims.modules.notification.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {

    Page<Notification> findByRecipientUserIdOrderByCreatedAtDesc(UUID recipientUserId, Pageable pageable);

    Page<Notification> findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc(UUID recipientUserId, Pageable pageable);

    long countByRecipientUserIdAndReadFalse(UUID recipientUserId);

    boolean existsByRecipientUserIdAndEventTypeAndTargetEntityIdAndCreatedAtGreaterThanEqual(
            UUID recipientUserId,
            String eventType,
            UUID targetEntityId,
            Instant since
    );

    @Modifying
    @Query("UPDATE Notification n SET n.read = true, n.readAt = :now WHERE n.recipientUserId = :userId AND n.read = false")
    int markAllReadForUser(@Param("userId") UUID userId, @Param("now") Instant now);
}
