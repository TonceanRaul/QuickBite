package com.quickbite.payment.kafka;

import com.quickbite.events.OrderPlacedEvent;
import com.quickbite.payment.domain.PaymentService;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class PaymentEventListener {
    private final PaymentService paymentService;
    public PaymentEventListener(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @KafkaListener(topics = "order.placed", groupId = "payment-service")
    public void onOrderPlaced(OrderPlacedEvent event) {
        paymentService.process(event);
    }
}
