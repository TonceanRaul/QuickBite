package com.quickbite.order.domain;

import com.quickbite.order.kafka.OrderEventPublisher;
import com.quickbite.order.repository.OrderRepository;
import com.quickbite.events.OrderPlacedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final OrderRepository repository;
    private final OrderEventPublisher publisher;

    public OrderService(OrderRepository repository, OrderEventPublisher publisher) {
        this.repository = repository;
        this.publisher = publisher;
    }

    /**
     * Creates an order in PENDING and emits order.placed to kick off the saga.
     */
    @Transactional
    public Order placeOrder(String customerId, String restaurantId, List<OrderItem> items) {
        BigDecimal total = items.stream()
                .map(i -> i.getUnitPrice().multiply(BigDecimal.valueOf(i.getQuantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        String orderId = UUID.randomUUID().toString();
        Order order = new Order(orderId, customerId, restaurantId, total, "EUR", items);
        repository.save(order);
        log.info("Order {} created in PENDING for customer {}", orderId, customerId);

        var event = new OrderPlacedEvent(
                orderId, customerId, restaurantId,
                items.stream().map(i -> new OrderPlacedEvent.LineItem(
                        i.getMenuItemId(), i.getName(), i.getQuantity(), i.getUnitPrice())).toList(),
                total, "EUR", Instant.now());

        // Published after commit so we never emit an event for an order that failed to persist.
        publisher.publishOrderPlaced(event);
        return order;
    }

    @Transactional
    public void confirm(String orderId) {
        repository.findById(orderId).ifPresent(o -> {
            o.markConfirmed();
            log.info("Order {} -> CONFIRMED", orderId);
        });
    }

    @Transactional
    public void cancel(String orderId, String reason) {
        repository.findById(orderId).ifPresent(o -> {
            o.markCancelled(reason);
            log.info("Order {} -> CANCELLED ({})", orderId, reason);
        });
    }

    @Transactional
    public void outForDelivery(String orderId, String driverName, int etaMinutes) {
        repository.findById(orderId).ifPresent(o -> {
            o.markOutForDelivery(driverName, etaMinutes);
            log.info("Order {} -> OUT_FOR_DELIVERY (driver {}, eta {}m)", orderId, driverName, etaMinutes);
        });
    }

    @Transactional(readOnly = true)
    public Order get(String orderId) {
        return repository.findById(orderId)
                .orElseThrow(() -> new OrderNotFoundException(orderId));
    }

    @Transactional(readOnly = true)
    public List<Order> listForCustomer(String customerId) {
        return repository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }
}
