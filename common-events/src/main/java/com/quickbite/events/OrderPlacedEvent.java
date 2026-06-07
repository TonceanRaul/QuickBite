package com.quickbite.events;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Emitted by the Order service when a new order is created in PENDING state.
 * Consumed by the Payment service to initiate a charge.
 *
 * Topic: order.placed
 */
public record OrderPlacedEvent(
        String orderId,
        String customerId,
        String restaurantId,
        List<LineItem> items,
        BigDecimal totalAmount,
        String currency,
        Instant occurredAt
) {
    public record LineItem(String menuItemId, String name, int quantity, BigDecimal unitPrice) {}
}
