package com.quickbite.order.kafka;

import com.quickbite.events.OrderPlacedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
public class OrderEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(OrderEventPublisher.class);
    public static final String TOPIC_ORDER_PLACED = "order.placed";

    private final KafkaTemplate<String, Object> kafkaTemplate;

    public OrderEventPublisher(KafkaTemplate<String, Object> kafkaTemplate) {
        this.kafkaTemplate = kafkaTemplate;
    }

    public void publishOrderPlaced(OrderPlacedEvent event) {
        // Key by orderId so all events for one order land on the same partition (ordering).
        kafkaTemplate.send(TOPIC_ORDER_PLACED, event.orderId(), event);
        log.info("Published order.placed for order {}", event.orderId());
    }
}
