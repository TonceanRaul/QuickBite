package com.quickbite.order;

import com.quickbite.events.DriverAssignedEvent;
import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import com.quickbite.order.domain.Order;
import com.quickbite.order.domain.OrderItem;
import com.quickbite.order.domain.OrderService;
import com.quickbite.order.domain.OrderStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.security.oauth2.resource.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.KafkaContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static java.util.concurrent.TimeUnit.SECONDS;

/**
 * Spins up real Kafka + Postgres in Docker (via Testcontainers) and drives the
 * Order service through the saga by publishing the events the other services would emit.
 * Security is effectively bypassed here because we call OrderService directly, not HTTP.
 */
@SpringBootTest
@Testcontainers
class OrderSagaIntegrationTest {

    @Container
    static KafkaContainer kafka = new KafkaContainer(
            DockerImageName.parse("confluentinc/cp-kafka:7.6.1"));

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16")
            .withDatabaseName("orderdb").withUsername("order").withPassword("order");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        // Disable JWT validation in this slice — no Keycloak in the test.
        registry.add("spring.security.oauth2.resourceserver.jwt.issuer-uri", () -> "");
        registry.add("spring.autoconfigure.exclude",
            () -> "org.springframework.boot.autoconfigure.security.oauth2.resource.servlet.OAuth2ResourceServerAutoConfiguration");
    }

    @Autowired OrderService orderService;
    @Autowired KafkaTemplate<String, Object> kafkaTemplate;

    private Order placePending() {
        return orderService.placeOrder("cust1", "rest1",
                List.of(new OrderItem("m1", "Burger", 2, new BigDecimal("21.00"))));
    }

    @Test
    void happyPath_paymentThenDriver_movesOrderToOutForDelivery() {
        Order order = placePending();
        String id = order.getId();

        kafkaTemplate.send("payment.settled", id,
                new PaymentSettledEvent("p1", id, "cust1", new BigDecimal("42.00"), "EUR", Instant.now()));

        await().atMost(15, SECONDS).untilAsserted(() ->
                assertThat(orderService.get(id).getStatus()).isEqualTo(OrderStatus.CONFIRMED));

        kafkaTemplate.send("driver.assigned", id,
                new DriverAssignedEvent("d1", id, "drv-1", "Andrei", 25, Instant.now()));

        await().atMost(15, SECONDS).untilAsserted(() -> {
            Order o = orderService.get(id);
            assertThat(o.getStatus()).isEqualTo(OrderStatus.OUT_FOR_DELIVERY);
            assertThat(o.getDriverName()).isEqualTo("Andrei");
        });
    }

    @Test
    void compensationPath_paymentFailed_cancelsOrder() {
        Order order = placePending();
        String id = order.getId();

        kafkaTemplate.send("payment.failed", id,
                new PaymentFailedEvent(id, "cust1", "card declined", Instant.now()));

        await().atMost(15, SECONDS).untilAsserted(() -> {
            Order o = orderService.get(id);
            assertThat(o.getStatus()).isEqualTo(OrderStatus.CANCELLED);
            assertThat(o.getCancelReason()).isEqualTo("card declined");
        });
    }
}
