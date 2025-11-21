-- TitanTicket Database Schema
-- 高并发演唱会抢票系统数据库设计

-- ============================================
-- 1. 演出信息表 (events)
-- ============================================
CREATE TABLE IF NOT EXISTS `events` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '演出ID',
    `name` VARCHAR(255) NOT NULL COMMENT '演出名称',
    `artist` VARCHAR(255) NOT NULL COMMENT '艺人/乐队',
    `venue` VARCHAR(255) NOT NULL COMMENT '场馆名称',
    `event_time` DATETIME NOT NULL COMMENT '演出时间',
    `total_seats` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '总座位数',
    `available_seats` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '可用座位数',
    `price_min` DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '最低票价',
    `price_max` DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '最高票价',
    `sale_start_time` DATETIME NOT NULL COMMENT '开售时间',
    `sale_end_time` DATETIME NOT NULL COMMENT '停售时间',
    `status` TINYINT NOT NULL DEFAULT 0 COMMENT '状态: 0-未开售, 1-售票中, 2-已结束',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    -- 索引优化：按状态和开售时间查询热门演出
    INDEX `idx_status_sale_time` (`status`, `sale_start_time`),
    -- 索引优化：按艺人搜索
    INDEX `idx_artist` (`artist`),
    -- 索引优化：按场馆查询
    INDEX `idx_venue` (`venue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='演出信息表';

-- ============================================
-- 2. 座位表 (seats) - 核心表
-- ============================================
CREATE TABLE IF NOT EXISTS `seats` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '座位ID',
    `event_id` BIGINT UNSIGNED NOT NULL COMMENT '演出ID',
    `section` VARCHAR(50) NOT NULL DEFAULT 'A' COMMENT '区域 (A区/B区/VIP等)',
    `row_num` INT UNSIGNED NOT NULL COMMENT '排号 (1-50)',
    `col_num` INT UNSIGNED NOT NULL COMMENT '座号 (1-50)',
    `price` DECIMAL(10,2) NOT NULL COMMENT '票价',
    `status` TINYINT NOT NULL DEFAULT 0 COMMENT '状态: 0-可选, 1-已锁定, 2-已售',
    `locked_by` BIGINT UNSIGNED DEFAULT NULL COMMENT '锁定用户ID',
    `locked_at` DATETIME DEFAULT NULL COMMENT '锁定时间',
    `version` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '乐观锁版本号',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    -- 核心索引：根据演出ID查询所有座位
    INDEX `idx_event_id` (`event_id`),
    -- 核心索引：精准查询特定座位（用于锁定操作）
    UNIQUE INDEX `idx_event_row_col` (`event_id`, `section`, `row_num`, `col_num`),
    -- 索引优化：查询可用座位
    INDEX `idx_event_status` (`event_id`, `status`),
    -- 索引优化：清理过期锁定
    INDEX `idx_locked_at` (`locked_at`),
    -- 外键约束
    CONSTRAINT `fk_seats_event` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='座位表';

-- ============================================
-- 3. 订单表 (orders)
-- ============================================
CREATE TABLE IF NOT EXISTS `orders` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '订单ID',
    `order_no` VARCHAR(64) NOT NULL COMMENT '订单号 (业务唯一)',
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID',
    `event_id` BIGINT UNSIGNED NOT NULL COMMENT '演出ID',
    `seat_id` BIGINT UNSIGNED NOT NULL COMMENT '座位ID',
    `amount` DECIMAL(10,2) NOT NULL COMMENT '订单金额',
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING_PAYMENT' COMMENT '状态: PENDING_PAYMENT, PAID, CANCELLED, EXPIRED',
    `payment_method` VARCHAR(20) DEFAULT NULL COMMENT '支付方式',
    `paid_at` DATETIME DEFAULT NULL COMMENT '支付时间',
    `timeout_time` DATETIME NOT NULL COMMENT '支付超时时间',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    -- 业务唯一索引：订单号
    UNIQUE INDEX `idx_order_no` (`order_no`),
    -- 核心索引：用户查询自己的订单
    INDEX `idx_user_id` (`user_id`),
    -- 核心索引：查询座位的订单状态
    UNIQUE INDEX `idx_seat_id` (`seat_id`),
    -- 索引优化：查询待支付订单（用于超时处理）
    INDEX `idx_status_timeout` (`status`, `timeout_time`),
    -- 索引优化：按演出查询订单
    INDEX `idx_event_id` (`event_id`),
    -- 外键约束
    CONSTRAINT `fk_orders_event` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`),
    CONSTRAINT `fk_orders_seat` FOREIGN KEY (`seat_id`) REFERENCES `seats`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='订单表';

-- ============================================
-- 4. 用户表 (users) - 简化版
-- ============================================
CREATE TABLE IF NOT EXISTS `users` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
    `username` VARCHAR(50) NOT NULL COMMENT '用户名',
    `phone` VARCHAR(20) NOT NULL COMMENT '手机号',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希',
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE INDEX `idx_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- ============================================
-- 索引优化策略说明
-- ============================================
/*
1. seats表的 idx_event_row_col 索引：
   - 唯一索引确保同一场演出不会有重复座位
   - 用于 SELECT ... WHERE event_id=? AND row_num=? AND col_num=?
   - 支持乐观锁更新

2. seats表的 idx_event_status 索引：
   - 覆盖索引，快速查询某场演出的可用座位
   - 用于前端加载座位图

3. orders表的 idx_status_timeout 索引：
   - 组合索引用于定时任务扫描超时订单
   - SELECT * FROM orders WHERE status='PENDING_PAYMENT' AND timeout_time < NOW()

4. 乐观锁策略：
   - seats表的version字段
   - UPDATE seats SET status=1, version=version+1 WHERE id=? AND version=?
   - 如果affected_rows=0，说明被其他事务修改，需要重试或失败
*/

-- ============================================
-- 初始化测试数据
-- ============================================
-- 插入测试演出
INSERT INTO `events` (`name`, `artist`, `venue`, `event_time`, `total_seats`, `available_seats`, `price_min`, `price_max`, `sale_start_time`, `sale_end_time`, `status`)
VALUES ('TitanTicket Test Concert', 'Test Artist', 'National Stadium', '2024-06-01 20:00:00', 2500, 2500, 280.00, 1280.00, '2024-01-01 10:00:00', '2024-06-01 18:00:00', 1);

-- 生成50x50座位矩阵（存储过程）
DELIMITER //
CREATE PROCEDURE IF NOT EXISTS `generate_seats`(IN p_event_id BIGINT, IN p_rows INT, IN p_cols INT)
BEGIN
    DECLARE v_row INT DEFAULT 1;
    DECLARE v_col INT DEFAULT 1;
    DECLARE v_price DECIMAL(10,2);

    WHILE v_row <= p_rows DO
        SET v_col = 1;
        WHILE v_col <= p_cols DO
            -- 根据排数设置价格：前排贵，后排便宜
            SET v_price = CASE
                WHEN v_row <= 10 THEN 1280.00
                WHEN v_row <= 25 THEN 880.00
                WHEN v_row <= 40 THEN 580.00
                ELSE 280.00
            END;

            INSERT INTO `seats` (`event_id`, `section`, `row_num`, `col_num`, `price`, `status`, `version`)
            VALUES (p_event_id, 'A', v_row, v_col, v_price, 0, 0);

            SET v_col = v_col + 1;
        END WHILE;
        SET v_row = v_row + 1;
    END WHILE;
END //
DELIMITER ;

-- 为测试演出生成座位
CALL generate_seats(1, 50, 50);

-- 插入测试用户
INSERT INTO `users` (`username`, `phone`, `password_hash`)
VALUES ('testuser', '13800138000', '$2a$10$N9qo8uLOickgx2ZMRZoMy.MQDq');
