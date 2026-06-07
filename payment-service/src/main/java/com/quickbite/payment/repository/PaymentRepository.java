package com.quickbite.payment.repository;

import com.quickbite.payment.domain.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, String> {
    // Idempotency: one payment per order. If we've seen this order, skip reprocessing.
    Optional<Payment> findByOrderId(String orderId);
}
