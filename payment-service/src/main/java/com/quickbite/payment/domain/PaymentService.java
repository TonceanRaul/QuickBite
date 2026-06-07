package com.quickbite.payment.domain;

import com.quickbite.events.OrderPlacedEvent;
import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import com.quickbite.payment.kafka.PaymentEventPublisher;
import com.quickbite.payment.repository.PaymentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRepository repository;
    private final PaymentEventPublisher publisher;

    /**
     * Simulated gateway rule: charges above this threshold are declined.
     * Lets you deterministically exercise the compensation path in tests / by hand.
     */
    @Value("${quickbite.payment.decline-above:200.00}")
    private BigDecimal declineAbove;

    public PaymentService(PaymentRepository repository, PaymentEventPublisher publisher) {
        this.repository = repository;
        this.publisher = publisher;
    }

    @Transactional
    public void process(OrderPlacedEvent event) {
        // Idempotency guard: if we've already processed this order, do nothing.
        if (repository.findByOrderId(event.orderId()).isPresent()) {
            log.info("Order {} already has a payment record, skipping (idempotent)", event.orderId());
            return;
        }

        boolean approved = event.totalAmount().compareTo(declineAbove) <= 0;

        if (approved) {
            Payment p = new Payment(UUID.randomUUID().toString(), event.orderId(),
                    event.customerId(), event.totalAmount(), event.currency(),
                    PaymentStatus.SETTLED, null);
            repository.save(p);
            publisher.publishSettled(new PaymentSettledEvent(
                    p.getId(), event.orderId(), event.customerId(),
                    event.totalAmount(), event.currency(), Instant.now()));
            log.info("Payment SETTLED for order {} (amount {})", event.orderId(), event.totalAmount());
        } else {
            String reason = "Amount " + event.totalAmount() + " exceeds limit " + declineAbove;
            Payment p = new Payment(UUID.randomUUID().toString(), event.orderId(),
                    event.customerId(), event.totalAmount(), event.currency(),
                    PaymentStatus.FAILED, reason);
            repository.save(p);
            publisher.publishFailed(new PaymentFailedEvent(
                    event.orderId(), event.customerId(), reason, Instant.now()));
            log.info("Payment FAILED for order {}: {}", event.orderId(), reason);
        }
    }
}
