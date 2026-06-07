package com.quickbite.payment;

import com.quickbite.events.OrderPlacedEvent;
import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import com.quickbite.payment.domain.Payment;
import com.quickbite.payment.domain.PaymentService;
import com.quickbite.payment.domain.PaymentStatus;
import com.quickbite.payment.kafka.PaymentEventPublisher;
import com.quickbite.payment.repository.PaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for payment decisioning. Repository + publisher are mocked,
 * so these run instantly and assert exactly which event gets emitted.
 */
class PaymentServiceTest {

    private PaymentRepository repository;
    private PaymentEventPublisher publisher;
    private PaymentService service;

    @BeforeEach
    void setUp() {
        repository = mock(PaymentRepository.class);
        publisher = mock(PaymentEventPublisher.class);
        service = new PaymentService(repository, publisher);
        ReflectionTestUtils.setField(service, "declineAbove", new BigDecimal("200.00"));
    }

    private OrderPlacedEvent orderFor(String amount) {
        return new OrderPlacedEvent("o1", "cust1", "rest1",
                List.of(new OrderPlacedEvent.LineItem("m1", "Item", 1, new BigDecimal(amount))),
                new BigDecimal(amount), "EUR", Instant.now());
    }

    @Test
    void chargeUnderLimitSettles() {
        when(repository.findByOrderId("o1")).thenReturn(Optional.empty());
        service.process(orderFor("50.00"));
        verify(publisher).publishSettled(any(PaymentSettledEvent.class));
        verify(publisher, never()).publishFailed(any());
    }

    @Test
    void chargeOverLimitFails() {
        when(repository.findByOrderId("o1")).thenReturn(Optional.empty());
        service.process(orderFor("250.00"));
        verify(publisher).publishFailed(any(PaymentFailedEvent.class));
        verify(publisher, never()).publishSettled(any());
    }

    @Test
    void alreadyProcessedOrderIsSkipped() {
        when(repository.findByOrderId("o1")).thenReturn(Optional.of(
                new Payment("p1", "o1", "cust1", new BigDecimal("50.00"), "EUR",
                        PaymentStatus.SETTLED, null)));
        service.process(orderFor("50.00"));
        verify(publisher, never()).publishSettled(any());
        verify(publisher, never()).publishFailed(any());
        verify(repository, never()).save(any());
    }
}
