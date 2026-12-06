package com.swiftdrop.parcel.service;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class ParcelEventPublisher {

    private static final String EXCHANGE = "swiftdrop.parcel.exchange";

    private final RabbitTemplate rabbitTemplate;

    public ParcelEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    // 1. Publish parcel created event
    public void publishParcelCreated(
            UUID parcelId,
            String trackingNumber,
            String status,
            String pickupAddress,
            String dropoffAddress,
            BigDecimal estimatedFee,
            Instant createdAt) {

        Map<String, Object> eventData = new HashMap<>();

        eventData.put("eventId", UUID.randomUUID().toString());
        eventData.put("eventType", "PARCEL_CREATED");
        eventData.put("id", parcelId.toString());
        eventData.put("parcelId", parcelId.toString());
        eventData.put("trackingNumber", trackingNumber);
        eventData.put("status", status != null ? status : "CREATED");
        eventData.put("currentStatus", status != null ? status : "CREATED");
        eventData.put("createdAt", createdAt.toString());
        eventData.put("deliveredAt", null);
        eventData.put("pickupAddress", pickupAddress);
        eventData.put("dropoffAddress", dropoffAddress);
        eventData.put("estimatedFee", estimatedFee);

        rabbitTemplate.convertAndSend(
                EXCHANGE,
                "parcel.created",
                eventData);

        System.out.println(
                "Published Parcel Created Event: " + parcelId);
    }

    // 2. Publish parcel status updated event
    public void publishParcelStatusUpdated(
            UUID parcelId,
            String trackingNumber,
            String status,
            UUID courierId,
            Instant createdAt) {

        Map<String, Object> eventData = new HashMap<>();

        eventData.put("eventId", UUID.randomUUID().toString());
        eventData.put("eventType", "PARCEL_STATUS_UPDATED");
        eventData.put("id", parcelId.toString());
        eventData.put("parcelId", parcelId.toString());
        eventData.put("trackingNumber", trackingNumber);
        eventData.put("status", status);
        eventData.put("currentStatus", status);
        eventData.put("createdAt", createdAt.toString());
        eventData.put("deliveredAt", "DELIVERED".equals(status) ? Instant.now().toString() : null);

        if (courierId != null) {
            eventData.put("courierId", courierId.toString());
        }

        rabbitTemplate.convertAndSend(
                EXCHANGE,
                "parcel.status.updated",
                eventData);

        System.out.println(
                "Published Parcel Status Updated Event: "
                        + parcelId
                        + " | Status: "
                        + status);
    }
}