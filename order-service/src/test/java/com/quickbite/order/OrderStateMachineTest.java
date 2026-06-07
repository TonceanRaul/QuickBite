package com.quickbite.order;

import com.quickbite.order.domain.Order;
import com.quickbite.order.domain.OrderItem;
import com.quickbite.order.domain.OrderStatus;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Pure unit tests for the order state machine. No Spring, no Kafka, no DB — fast.
 * These prove the saga's guard conditions: duplicate / out-of-order events are safe.
 */
class OrderStateMachineTest {

    private Order newOrder() {
        return new Order("o1", "cust1", "rest1", new BigDecimal("42.00"), "EUR",
                List.of(new OrderItem("m1", "Burger", 2, new BigDecimal("21.00"))));
    }

    @Test
    void newOrderStartsPending() {
        assertThat(newOrder().getStatus()).isEqualTo(OrderStatus.PENDING);
    }

    @Test
    void confirmMovesPendingToConfirmed() {
        Order o = newOrder();
        o.markConfirmed();
        assertThat(o.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
    }

    @Test
    void confirmIsIdempotent() {
        Order o = newOrder();
        o.markConfirmed();
        o.markConfirmed(); // duplicate payment.settled event
        assertThat(o.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
    }

    @Test
    void outForDeliveryRequiresConfirmedFirst() {
        Order o = newOrder();
        // driver.assigned arrives before payment.settled was processed -> ignored
        o.markOutForDelivery("Andrei", 20);
        assertThat(o.getStatus()).isEqualTo(OrderStatus.PENDING);

        o.markConfirmed();
        o.markOutForDelivery("Andrei", 20);
        assertThat(o.getStatus()).isEqualTo(OrderStatus.OUT_FOR_DELIVERY);
        assertThat(o.getDriverName()).isEqualTo("Andrei");
        assertThat(o.getEtaMinutes()).isEqualTo(20);
    }

    @Test
    void cancelFromPendingIsTheCompensationPath() {
        Order o = newOrder();
        o.markCancelled("card declined");
        assertThat(o.getStatus()).isEqualTo(OrderStatus.CANCELLED);
        assertThat(o.getCancelReason()).isEqualTo("card declined");
    }

    @Test
    void cannotCancelOnceOutForDelivery() {
        Order o = newOrder();
        o.markConfirmed();
        o.markOutForDelivery("Maria", 30);
        o.markCancelled("too late");
        assertThat(o.getStatus()).isEqualTo(OrderStatus.OUT_FOR_DELIVERY);
    }
}
