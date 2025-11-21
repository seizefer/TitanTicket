// core/src/main/java/com/titanticket/entity/Order.java
// 订单实体类

package com.titanticket.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@TableName("orders")
public class Order {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String orderNo;

    private Long userId;

    private Long eventId;

    private Long seatId;

    private BigDecimal amount;

    // 状态: PENDING_PAYMENT, PAID, CANCELLED, EXPIRED
    private String status;

    private String paymentMethod;

    private LocalDateTime paidAt;

    private LocalDateTime timeoutTime;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
