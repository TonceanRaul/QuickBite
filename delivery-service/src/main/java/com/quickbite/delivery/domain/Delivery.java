package com.quickbite.delivery.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "deliveries")
public class Delivery {
    @Id private String id;
    @Column(nullable = false, unique = true) private String orderId;
    @Column(nullable = false) private String driverId;
    @Column(nullable = false) private String driverName;
    @Column(nullable = false) private int etaMinutes;
    @Column(nullable = false) private Instant createdAt;

    protected Delivery() {}
    public Delivery(String id, String orderId, String driverId, String driverName, int etaMinutes) {
        this.id = id; this.orderId = orderId; this.driverId = driverId;
        this.driverName = driverName; this.etaMinutes = etaMinutes; this.createdAt = Instant.now();
    }
    public String getId() { return id; }
    public String getOrderId() { return orderId; }
    public String getDriverId() { return driverId; }
    public String getDriverName() { return driverName; }
    public int getEtaMinutes() { return etaMinutes; }
}
