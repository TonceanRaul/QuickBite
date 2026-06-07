package com.quickbite.order.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class OrderItem {
    @Column(nullable = false) private String menuItemId;
    @Column(nullable = false) private String name;
    @Column(nullable = false) private int quantity;
    @Column(nullable = false) private BigDecimal unitPrice;

    protected OrderItem() { }
    public OrderItem(String menuItemId, String name, int quantity, BigDecimal unitPrice) {
        this.menuItemId = menuItemId; this.name = name;
        this.quantity = quantity; this.unitPrice = unitPrice;
    }
    public String getMenuItemId() { return menuItemId; }
    public String getName() { return name; }
    public int getQuantity() { return quantity; }
    public BigDecimal getUnitPrice() { return unitPrice; }
}
