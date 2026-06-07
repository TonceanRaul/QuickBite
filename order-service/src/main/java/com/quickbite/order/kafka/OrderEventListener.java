package com.quickbite.order.kafka;

import com.quickbite.events.DriverAssignedEvent;
import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import com.quickbite.order.domain.OrderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * The Order service is the saga orchestrator: it reacts to downstream events
 * and advances (or compensates) the order's state.
 */
@Component
public class OrderEventListener {

    private static final Logger log = LoggerFactory.getLogger(OrderEventListener.class);
    private final OrderService orderService;

    public OrderEventListener(OrderService orderService) {
        this.orderService = orderService;
    }

    @KafkaListener(topics = "payment.settled", groupId = "order-service", containerFactory = "paymentSettledFactory")
    public void onPaymentSettled(PaymentSettledEvent event) {
        log.info("Received payment.settled for order {}", event.orderId());
        orderService.confirm(event.orderId());
    }

    @KafkaListener(topics = "payment.failed", groupId = "order-service", containerFactory = "paymentFailedFactory")
    public void onPaymentFailed(PaymentFailedEvent event) {
        log.info("Received payment.failed for order {} ({})", event.orderId(), event.reason());
        orderService.cancel(event.orderId(), event.reason());
    }

    @KafkaListener(topics = "driver.assigned", groupId = "order-service", containerFactory = "driverAssignedFactory")
    public void onDriverAssigned(DriverAssignedEvent event) {
        log.info("Received driver.assigned for order {}", event.orderId());
        orderService.outForDelivery(event.orderId(), event.driverName(), event.etaMinutes());
    }
}
