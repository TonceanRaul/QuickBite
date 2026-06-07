package com.quickbite.delivery.domain;

import com.quickbite.delivery.kafka.DeliveryEventPublisher;
import com.quickbite.delivery.repository.DeliveryRepository;
import com.quickbite.events.DriverAssignedEvent;
import com.quickbite.events.PaymentSettledEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class DeliveryService {

    private static final Logger log = LoggerFactory.getLogger(DeliveryService.class);

    // A tiny in-memory roster of drivers. In prod this is a fleet table / dispatch system.
    private static final List<String[]> DRIVERS = List.of(
            new String[]{"drv-1", "Andrei Popescu"},
            new String[]{"drv-2", "Maria Ionescu"},
            new String[]{"drv-3", "Cristian Dumitru"},
            new String[]{"drv-4", "Elena Stan"}
    );

    private final DeliveryRepository repository;
    private final DeliveryEventPublisher publisher;

    public DeliveryService(DeliveryRepository repository, DeliveryEventPublisher publisher) {
        this.repository = repository;
        this.publisher = publisher;
    }

    @Transactional
    public void assignDriver(PaymentSettledEvent event) {
        // Idempotency: one delivery per order.
        if (repository.findByOrderId(event.orderId()).isPresent()) {
            log.info("Order {} already has a delivery, skipping (idempotent)", event.orderId());
            return;
        }

        String[] driver = DRIVERS.get(ThreadLocalRandom.current().nextInt(DRIVERS.size()));
        int eta = ThreadLocalRandom.current().nextInt(15, 46); // 15-45 min

        Delivery delivery = new Delivery(UUID.randomUUID().toString(),
                event.orderId(), driver[0], driver[1], eta);
        repository.save(delivery);

        publisher.publishDriverAssigned(new DriverAssignedEvent(
                delivery.getId(), event.orderId(), driver[0], driver[1], eta, Instant.now()));
        log.info("Assigned driver {} to order {} (eta {}m)", driver[1], event.orderId(), eta);
    }
}
