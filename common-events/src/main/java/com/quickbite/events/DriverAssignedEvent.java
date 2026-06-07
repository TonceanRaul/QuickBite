package com.quickbite.events;

import java.time.Instant;

/**
 * Emitted by the Delivery service once a driver is assigned to a paid order.
 * Consumed by the Order service (-> OUT_FOR_DELIVERY).
 *
 * Topic: driver.assigned
 */
public record DriverAssignedEvent(
        String deliveryId,
        String orderId,
        String driverId,
        String driverName,
        int etaMinutes,
        Instant occurredAt
) {}
