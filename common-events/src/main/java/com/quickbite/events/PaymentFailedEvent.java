package com.quickbite.events;

import java.time.Instant;

/**
 * Emitted by the Payment service when a charge is declined.
 * Consumed by the Order service to compensate (-> CANCELLED).
 * This is the saga's compensation path.
 *
 * Topic: payment.failed
 */
public record PaymentFailedEvent(
        String orderId,
        String customerId,
        String reason,
        Instant occurredAt
) {}
