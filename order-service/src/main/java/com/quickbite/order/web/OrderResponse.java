package com.quickbite.order.web;

import com.quickbite.order.domain.Order;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderResponse(
        String id,
        String customerId,
        String restaurantId,
        String status,
        BigDecimal totalAmount,
        String currency,
        List<Line> items,
        String driverName,
        Integer etaMinutes,
        String cancelReason,
        Instant createdAt,
        Instant updatedAt
) {
    public record Line(String menuItemId, String name, int quantity, BigDecimal unitPrice) {}

    public static OrderResponse from(Order o) {
        return new OrderResponse(
                o.getId(), o.getCustomerId(), o.getRestaurantId(),
                o.getStatus().name(), o.getTotalAmount(), o.getCurrency(),
                o.getItems().stream().map(i -> new Line(
                        i.getMenuItemId(), i.getName(), i.getQuantity(), i.getUnitPrice())).toList(),
                o.getDriverName(), o.getEtaMinutes(), o.getCancelReason(),
                o.getCreatedAt(), o.getUpdatedAt());
    }
}
