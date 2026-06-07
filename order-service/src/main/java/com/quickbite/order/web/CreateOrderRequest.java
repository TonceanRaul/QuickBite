package com.quickbite.order.web;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public record CreateOrderRequest(
        @NotBlank String restaurantId,
        @NotEmpty @Valid List<Item> items
) {
    public record Item(
            @NotBlank String menuItemId,
            @NotBlank String name,
            @Min(1) int quantity,
            @NotNull @Positive BigDecimal unitPrice
    ) {}
}
