// core/src/main/java/com/titanticket/mapper/SeatMapper.java
// 座位Mapper接口

package com.titanticket.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.titanticket.entity.Seat;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface SeatMapper extends BaseMapper<Seat> {

    /**
     * 根据演出ID、排号、座号查询座位
     * 用于精准定位座位
     */
    @Select("SELECT * FROM seats WHERE event_id = #{eventId} AND row_num = #{row} AND col_num = #{col}")
    Seat findByEventAndPosition(@Param("eventId") Long eventId,
                                 @Param("row") Integer row,
                                 @Param("col") Integer col);

    /**
     * 使用乐观锁更新座位状态
     * 只有当version匹配时才更新成功
     *
     * @return 受影响的行数，0表示更新失败（被其他事务抢占）
     */
    @Update("UPDATE seats SET status = #{status}, locked_by = #{lockedBy}, " +
            "locked_at = #{lockedAt}, version = version + 1 " +
            "WHERE id = #{id} AND version = #{version} AND status = 0")
    int lockSeatWithOptimisticLock(@Param("id") Long id,
                                    @Param("status") Integer status,
                                    @Param("lockedBy") Long lockedBy,
                                    @Param("lockedAt") java.time.LocalDateTime lockedAt,
                                    @Param("version") Integer version);

    /**
     * 释放座位锁定
     */
    @Update("UPDATE seats SET status = 0, locked_by = NULL, locked_at = NULL, version = version + 1 " +
            "WHERE id = #{seatId}")
    int releaseSeat(@Param("seatId") Long seatId);
}
