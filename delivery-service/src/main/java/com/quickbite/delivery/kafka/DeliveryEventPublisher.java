package com.quickbite.delivery.kafka;

import com.quickbite.events.DriverAssignedEvent;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class DeliveryEventPublisher {
    private final KafkaTemplate<String, Object> kafkaTemplate;
    public DeliveryEventPublisher(KafkaTemplate<String, Object> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }
    public void publishDriverAssigned(DriverAssignedEvent e) {
        kafkaTemplate.send("driver.assigned", e.orderId(), e);
    }
}
