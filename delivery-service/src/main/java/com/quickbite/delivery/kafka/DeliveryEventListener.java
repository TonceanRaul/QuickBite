package com.quickbite.delivery.kafka;

import com.quickbite.events.PaymentSettledEvent;
import com.quickbite.delivery.domain.DeliveryService;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
public class DeliveryEventListener {
    private final DeliveryService deliveryService;
    public DeliveryEventListener(DeliveryService deliveryService) {
        this.deliveryService = deliveryService;
    }

    @KafkaListener(topics = "payment.settled", groupId = "delivery-service")
    public void onPaymentSettled(PaymentSettledEvent event) {
        deliveryService.assignDriver(event);
    }
}
