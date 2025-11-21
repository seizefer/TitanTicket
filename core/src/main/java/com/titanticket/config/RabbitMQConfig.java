// core/src/main/java/com/titanticket/config/RabbitMQConfig.java
// RabbitMQ 配置类

package com.titanticket.config;

import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    /**
     * 座位订单队列
     * durable: 持久化，重启后不丢失
     */
    @Bean
    public Queue seatOrdersQueue() {
        return QueueBuilder.durable("seat_orders")
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", "seat_orders_dlq")
                .build();
    }

    /**
     * 死信队列
     * 处理失败的消息
     */
    @Bean
    public Queue deadLetterQueue() {
        return QueueBuilder.durable("seat_orders_dlq").build();
    }

    /**
     * 消息转换器
     */
    @Bean
    public MessageConverter messageConverter() {
        return new Jackson2JsonMessageConverter();
    }
}
