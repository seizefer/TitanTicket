// core/src/main/java/com/titanticket/controller/OrderController.java
// 订单查询控制器 - 供前端轮询使用

package com.titanticket.controller;

import com.titanticket.entity.Order;
import com.titanticket.entity.Seat;
import com.titanticket.mapper.SeatMapper;
import com.titanticket.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/order")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class OrderController {

    private final OrderService orderService;
    private final SeatMapper seatMapper;

    /**
     * 查询订单状态
     * 前端轮询此接口获取订单处理结果
     */
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getOrderStatus(
            @RequestParam Long userId,
            @RequestParam Long eventId,
            @RequestParam Integer row,
            @RequestParam Integer col) {

        Map<String, Object> response = new HashMap<>();

        Order order = orderService.getOrderByUserAndEvent(userId, eventId, row, col);

        if (order == null) {
            // 订单还在处理中
            response.put("status", "PROCESSING");
            response.put("message", "Order is being processed");
        } else {
            response.put("status", order.getStatus());
            response.put("order_no", order.getOrderNo());
            response.put("amount", order.getAmount());
            response.put("timeout_time", order.getTimeoutTime());

            if ("PENDING_PAYMENT".equals(order.getStatus())) {
                response.put("message", "Please complete payment");
            } else if ("CANCELLED".equals(order.getStatus())) {
                response.put("message", "Order cancelled");
            }
        }

        return ResponseEntity.ok(response);
    }

    /**
     * 查询用户最新订单
     */
    @GetMapping("/latest")
    public ResponseEntity<Order> getLatestOrder(@RequestParam Long userId) {
        Order order = orderService.getLatestOrder(userId);
        return ResponseEntity.ok(order);
    }

    /**
     * 取消订单
     */
    @PostMapping("/cancel")
    public ResponseEntity<Map<String, Object>> cancelOrder(
            @RequestParam Long orderId,
            @RequestParam Long userId) {

        Map<String, Object> response = new HashMap<>();
        boolean success = orderService.cancelOrder(orderId, userId);

        if (success) {
            response.put("success", true);
            response.put("message", "Order cancelled successfully");
        } else {
            response.put("success", false);
            response.put("message", "Failed to cancel order");
        }

        return ResponseEntity.ok(response);
    }

    /**
     * 获取演出所有座位状态
     * 用于前端渲染座位图
     */
    @GetMapping("/seats/{eventId}")
    public ResponseEntity<List<Seat>> getSeats(@PathVariable Long eventId) {
        List<Seat> seats = seatMapper.selectList(
                new com.baomidou.mybatisplus.core.conditions.query.QueryWrapper<Seat>()
                        .eq("event_id", eventId)
                        .orderByAsc("row_num", "col_num")
        );
        return ResponseEntity.ok(seats);
    }
}
