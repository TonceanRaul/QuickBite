package com.quickbite.payment.kafka;

import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class PaymentEventPublisher {
    private final KafkaTemplate<String, Object> kafkaTemplate;
    public PaymentEventPublisher(KafkaTemplate<String, Object> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }
    public void publishSettled(PaymentSettledEvent e) {
        kafkaTemplate.send("payment.settled", e.orderId(), e);
    }
    public void publishFailed(PaymentFailedEvent e) {
        kafkaTemplate.send("payment.failed", e.orderId(), e);
    }
}
