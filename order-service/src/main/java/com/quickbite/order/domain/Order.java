package com.quickbite.order.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    private String id;

    @Column(nullable = false)
    private String customerId;

    @Column(nullable = false)
    private String restaurantId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    @Column(nullable = false)
    private BigDecimal totalAmount;

    @Column(nullable = false)
    private String currency;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "order_items", joinColumns = @JoinColumn(name = "order_id"))
    private List<OrderItem> items = new ArrayList<>();

    private String driverName;
    private Integer etaMinutes;
    private String cancelReason;

    @Column(nullable = false)
    private Instant createdAt;
    private Instant updatedAt;

    protected Order() { }

    public Order(String id, String customerId, String restaurantId,
                 BigDecimal totalAmount, String currency, List<OrderItem> items) {
        this.id = id;
        this.customerId = customerId;
        this.restaurantId = restaurantId;
        this.totalAmount = totalAmount;
        this.currency = currency;
        this.items = items;
        this.status = OrderStatus.PENDING;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    // --- State transitions. Guarded so out-of-order / duplicate events are safe (idempotency). ---

    public void markConfirmed() {
        if (this.status == OrderStatus.PENDING) {
            this.status = OrderStatus.CONFIRMED;
            touch();
        }
    }

    public void markOutForDelivery(String driverName, int etaMinutes) {
        if (this.status == OrderStatus.CONFIRMED) {
            this.status = OrderStatus.OUT_FOR_DELIVERY;
            this.driverName = driverName;
            this.etaMinutes = etaMinutes;
            touch();
        }
    }

    public void markCancelled(String reason) {
        // Only cancel if not already in a terminal/delivery state.
        if (this.status == OrderStatus.PENDING || this.status == OrderStatus.CONFIRMED) {
            this.status = OrderStatus.CANCELLED;
            this.cancelReason = reason;
            touch();
        }
    }

    private void touch() { this.updatedAt = Instant.now(); }

    public String getId() { return id; }
    public String getCustomerId() { return customerId; }
    public String getRestaurantId() { return restaurantId; }
    public OrderStatus getStatus() { return status; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public String getCurrency() { return currency; }
    public List<OrderItem> getItems() { return items; }
    public String getDriverName() { return driverName; }
    public Integer getEtaMinutes() { return etaMinutes; }
    public String getCancelReason() { return cancelReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
