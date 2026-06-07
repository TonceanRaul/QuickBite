package com.quickbite.order.config;

import com.quickbite.events.DriverAssignedEvent;
import com.quickbite.events.PaymentFailedEvent;
import com.quickbite.events.PaymentSettledEvent;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.ConcurrentKafkaListenerContainerFactory;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.support.serializer.ErrorHandlingDeserializer;
import org.springframework.kafka.support.serializer.JsonDeserializer;

import java.util.HashMap;
import java.util.Map;

@Configuration
public class KafkaConfig {

    @Value("${spring.kafka.bootstrap-servers}")
    private String bootstrapServers;

    // --- Topics: auto-created locally; provisioned on MSK in prod ---
    @Bean NewTopic orderPlaced()    { return TopicBuilder.name("order.placed").partitions(3).replicas(1).build(); }
    @Bean NewTopic paymentSettled() { return TopicBuilder.name("payment.settled").partitions(3).replicas(1).build(); }
    @Bean NewTopic paymentFailed()  { return TopicBuilder.name("payment.failed").partitions(3).replicas(1).build(); }
    @Bean NewTopic driverAssigned() { return TopicBuilder.name("driver.assigned").partitions(3).replicas(1).build(); }

    /**
     * Builds a typed consumer factory. Type headers are disabled on the producer side,
     * so each consumer is told exactly which class to deserialize into. ErrorHandlingDeserializer
     * wraps the JSON deserializer so a single poison message can't kill the listener.
     */
    private <T> ConsumerFactory<String, T> typedFactory(Class<T> type) {
        Map<String, Object> props = new HashMap<>();
        props.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
        props.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        props.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, ErrorHandlingDeserializer.class);
        props.put(ErrorHandlingDeserializer.VALUE_DESERIALIZER_CLASS, JsonDeserializer.class);
        props.put(JsonDeserializer.VALUE_DEFAULT_TYPE, type.getName());
        props.put(JsonDeserializer.TRUSTED_PACKAGES, "com.quickbite.events");
        props.put(JsonDeserializer.USE_TYPE_INFO_HEADERS, false);
        props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        return new DefaultKafkaConsumerFactory<>(props);
    }

    private <T> ConcurrentKafkaListenerContainerFactory<String, T> factoryFor(Class<T> type) {
        var factory = new ConcurrentKafkaListenerContainerFactory<String, T>();
        factory.setConsumerFactory(typedFactory(type));
        return factory;
    }

    @Bean
    ConcurrentKafkaListenerContainerFactory<String, PaymentSettledEvent> paymentSettledFactory() {
        return factoryFor(PaymentSettledEvent.class);
    }

    @Bean
    ConcurrentKafkaListenerContainerFactory<String, PaymentFailedEvent> paymentFailedFactory() {
        return factoryFor(PaymentFailedEvent.class);
    }

    @Bean
    ConcurrentKafkaListenerContainerFactory<String, DriverAssignedEvent> driverAssignedFactory() {
        return factoryFor(DriverAssignedEvent.class);
    }
}
