// core/src/main/java/com/titanticket/consumer/OrderConsumer.java
// RabbitMQ 消息消费者 - 核心订单处理逻辑

package com.titanticket.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.rabbitmq.client.Channel;
import com.titanticket.service.OrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderConsumer {

    private final OrderService orderService;
    private final ObjectMapper objectMapper;

    /**
     * 座位锁定消息结构
     */
    public static class SeatMessage {
        public Long user_id;
        public Long event_id;
        public Integer row;
        public Integer col;
        public LocalDateTime timestamp;
    }

    /**
     * 监听座位订单队列
     * 处理从Go网关发送的座位锁定请求
     *
     * 核心流程:
     * 1. 解析消息
     * 2. 调用OrderService处理订单（含数据库事务）
     * 3. 成功则ACK，失败则NACK（可重试或进入死信队列）
     */
    @RabbitListener(queues = "seat_orders")
    public void handleSeatOrder(Message message, Channel channel) throws Exception {
        long deliveryTag = message.getMessageProperties().getDeliveryTag();
        String messageBody = new String(message.getBody());

        log.info("Received seat order message: {}", messageBody);

        try {
            // 1. 解析消息
            SeatMessage seatMessage = objectMapper.readValue(messageBody, SeatMessage.class);

            // 2. 处理订单
            boolean success = orderService.processOrder(
                    seatMessage.user_id,
                    seatMessage.event_id,
                    seatMessage.row,
                    seatMessage.col
            );

            if (success) {
                // 3a. 成功，确认消息
                channel.basicAck(deliveryTag, false);
                log.info("Order processed successfully for user {} seat {}-{}",
                        seatMessage.user_id, seatMessage.row, seatMessage.col);
            } else {
                // 3b. 业务失败（如座位已被占），不重试
                channel.basicAck(deliveryTag, false);
                log.warn("Order processing failed (business logic) for user {} seat {}-{}",
                        seatMessage.user_id, seatMessage.row, seatMessage.col);
            }

        } catch (Exception e) {
            log.error("Error processing seat order: {}", e.getMessage(), e);

            // 判断是否需要重试
            Integer retryCount = (Integer) message.getMessageProperties()
                    .getHeaders().getOrDefault("x-retry-count", 0);

            if (retryCount < 3) {
                // 重新入队，等待重试
                channel.basicNack(deliveryTag, false, true);
                log.info("Message requeued for retry, count: {}", retryCount + 1);
            } else {
                // 超过重试次数，拒绝并进入死信队列
                channel.basicNack(deliveryTag, false, false);
                log.error("Message rejected after {} retries", retryCount);
            }
        }
    }
}
