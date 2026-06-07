package com.quickbite.events;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Emitted by the Payment service when a charge succeeds.
 * Consumed by the Order service (-> CONFIRMED) and Delivery service (-> assign driver).
 *
 * Topic: payment.settled
 */
public record PaymentSettledEvent(
        String paymentId,
        String orderId,
        String customerId,
        BigDecimal amount,
        String currency,
        Instant occurredAt
) {}
