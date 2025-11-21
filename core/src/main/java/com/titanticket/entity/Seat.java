// core/src/main/java/com/titanticket/entity/Seat.java
// 座位实体类

package com.titanticket.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@TableName("seats")
public class Seat {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long eventId;

    private String section;

    private Integer rowNum;

    private Integer colNum;

    private BigDecimal price;

    // 状态: 0-可选, 1-已锁定, 2-已售
    private Integer status;

    private Long lockedBy;

    private LocalDateTime lockedAt;

    // 乐观锁版本号
    @Version
    private Integer version;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
