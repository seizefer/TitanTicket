// core/src/main/java/com/titanticket/mapper/OrderMapper.java
// 订单Mapper接口

package com.titanticket.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.titanticket.entity.Order;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface OrderMapper extends BaseMapper<Order> {

    /**
     * 根据用户ID和座位ID查询订单
     */
    @Select("SELECT * FROM orders WHERE user_id = #{userId} AND seat_id = #{seatId} " +
            "ORDER BY created_at DESC LIMIT 1")
    Order findByUserAndSeat(@Param("userId") Long userId, @Param("seatId") Long seatId);

    /**
     * 查询用户最新的订单
     */
    @Select("SELECT * FROM orders WHERE user_id = #{userId} ORDER BY created_at DESC LIMIT 1")
    Order findLatestByUser(@Param("userId") Long userId);

    /**
     * 查询超时未支付的订单
     */
    @Select("SELECT * FROM orders WHERE status = 'PENDING_PAYMENT' AND timeout_time < NOW()")
    List<Order> findExpiredOrders();
}
