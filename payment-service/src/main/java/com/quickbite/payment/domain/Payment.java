package com.quickbite.payment.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "payments")
public class Payment {
    @Id private String id;
    @Column(nullable = false, unique = true) private String orderId;
    @Column(nullable = false) private String customerId;
    @Column(nullable = false) private BigDecimal amount;
    @Column(nullable = false) private String currency;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private PaymentStatus status;
    private String failureReason;
    @Column(nullable = false) private Instant createdAt;

    protected Payment() {}
    public Payment(String id, String orderId, String customerId, BigDecimal amount,
                   String currency, PaymentStatus status, String failureReason) {
        this.id = id; this.orderId = orderId; this.customerId = customerId;
        this.amount = amount; this.currency = currency; this.status = status;
        this.failureReason = failureReason; this.createdAt = Instant.now();
    }
    public String getId() { return id; }
    public String getOrderId() { return orderId; }
    public String getCustomerId() { return customerId; }
    public BigDecimal getAmount() { return amount; }
    public String getCurrency() { return currency; }
    public PaymentStatus getStatus() { return status; }
    public String getFailureReason() { return failureReason; }
}
