// core/src/main/java/com/titanticket/service/OrderService.java
// 订单服务 - 核心业务逻辑

package com.titanticket.service;

import com.titanticket.entity.Order;
import com.titanticket.entity.Seat;
import com.titanticket.mapper.OrderMapper;
import com.titanticket.mapper.SeatMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private final SeatMapper seatMapper;
    private final OrderMapper orderMapper;
    private final StringRedisTemplate redisTemplate;

    @Value("${titanticket.order.timeout-minutes:15}")
    private int orderTimeoutMinutes;

    /**
     * 处理座位锁定订单
     *
     * 核心逻辑：
     * 1. 查询座位信息
     * 2. 使用乐观锁更新座位状态
     * 3. 创建订单
     * 4. 如果任何步骤失败，回滚Redis锁
     *
     * @return true 处理成功，false 处理失败
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean processOrder(Long userId, Long eventId, Integer row, Integer col) {
        String redisLockKey = String.format("event:%d:seat:%d:%d:lock", eventId, row, col);

        try {
            // 1. 查询座位信息
            Seat seat = seatMapper.findByEventAndPosition(eventId, row, col);
            if (seat == null) {
                log.error("Seat not found: event={}, row={}, col={}", eventId, row, col);
                rollbackRedisLock(redisLockKey);
                return false;
            }

            // 2. 检查座位状态
            if (seat.getStatus() != 0) {
                log.warn("Seat already locked/sold: seatId={}, status={}", seat.getId(), seat.getStatus());
                rollbackRedisLock(redisLockKey);
                return false;
            }

            // 3. 使用乐观锁更新座位状态
            int affectedRows = seatMapper.lockSeatWithOptimisticLock(
                    seat.getId(),
                    1, // 状态改为已锁定
                    userId,
                    LocalDateTime.now(),
                    seat.getVersion()
            );

            if (affectedRows == 0) {
                // 乐观锁冲突，说明被其他事务抢先更新
                log.warn("Optimistic lock conflict for seat: {}", seat.getId());
                rollbackRedisLock(redisLockKey);
                return false;
            }

            // 4. 创建订单
            Order order = new Order();
            order.setOrderNo(generateOrderNo());
            order.setUserId(userId);
            order.setEventId(eventId);
            order.setSeatId(seat.getId());
            order.setAmount(seat.getPrice());
            order.setStatus("PENDING_PAYMENT");
            order.setTimeoutTime(LocalDateTime.now().plusMinutes(orderTimeoutMinutes));
            order.setCreatedAt(LocalDateTime.now());
            order.setUpdatedAt(LocalDateTime.now());

            orderMapper.insert(order);

            log.info("Order created successfully: orderNo={}, userId={}, seatId={}",
                    order.getOrderNo(), userId, seat.getId());

            return true;

        } catch (Exception e) {
            log.error("Error processing order: {}", e.getMessage(), e);
            // 事务会自动回滚，但需要手动回滚Redis
            rollbackRedisLock(redisLockKey);
            throw e; // 重新抛出以触发事务回滚
        }
    }

    /**
     * 回滚Redis锁定状态
     * 当数据库操作失败时调用
     */
    private void rollbackRedisLock(String lockKey) {
        try {
            Boolean deleted = redisTemplate.delete(lockKey);
            if (Boolean.TRUE.equals(deleted)) {
                log.info("Redis lock rolled back: {}", lockKey);
            }
        } catch (Exception e) {
            log.error("Failed to rollback Redis lock: {}", lockKey, e);
        }
    }

    /**
     * 生成订单号
     * 格式：TT + 时间戳 + 随机数
     */
    private String generateOrderNo() {
        return "TT" + System.currentTimeMillis() +
                UUID.randomUUID().toString().substring(0, 6).toUpperCase();
    }

    /**
     * 查询订单状态
     * 供前端轮询使用
     */
    public Order getOrderByUserAndEvent(Long userId, Long eventId, Integer row, Integer col) {
        Seat seat = seatMapper.findByEventAndPosition(eventId, row, col);
        if (seat == null) {
            return null;
        }
        return orderMapper.findByUserAndSeat(userId, seat.getId());
    }

    /**
     * 查询用户最新订单
     */
    public Order getLatestOrder(Long userId) {
        return orderMapper.findLatestByUser(userId);
    }

    /**
     * 取消订单
     */
    @Transactional(rollbackFor = Exception.class)
    public boolean cancelOrder(Long orderId, Long userId) {
        Order order = orderMapper.selectById(orderId);
        if (order == null || !order.getUserId().equals(userId)) {
            return false;
        }

        if (!"PENDING_PAYMENT".equals(order.getStatus())) {
            return false;
        }

        // 更新订单状态
        order.setStatus("CANCELLED");
        order.setUpdatedAt(LocalDateTime.now());
        orderMapper.updateById(order);

        // 释放座位
        seatMapper.releaseSeat(order.getSeatId());

        // 删除Redis锁
        Seat seat = seatMapper.selectById(order.getSeatId());
        if (seat != null) {
            String lockKey = String.format("event:%d:seat:%d:%d:lock",
                    order.getEventId(), seat.getRowNum(), seat.getColNum());
            redisTemplate.delete(lockKey);
        }

        log.info("Order cancelled: orderId={}, userId={}", orderId, userId);
        return true;
    }
}
