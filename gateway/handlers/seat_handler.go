// gateway/handlers/seat_handler.go
// 座位锁定处理器 - 核心高并发逻辑

package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"github.com/streadway/amqp"
)

// LockSeatRequest 锁定座位请求
type LockSeatRequest struct {
	EventID int64 `json:"event_id" binding:"required"`
	Row     int   `json:"row" binding:"required,min=1,max=50"`
	Col     int   `json:"col" binding:"required,min=1,max=50"`
}

// LockSeatResponse 锁定座位响应
type LockSeatResponse struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	OrderID string `json:"order_id,omitempty"`
}

// SeatMessage 发送到RabbitMQ的消息
type SeatMessage struct {
	UserID    int64     `json:"user_id"`
	EventID   int64     `json:"event_id"`
	Row       int       `json:"row"`
	Col       int       `json:"col"`
	Timestamp time.Time `json:"timestamp"`
}

// SeatHandler 座位处理器
type SeatHandler struct {
	redisClient *redis.Client
	amqpChannel *amqp.Channel
	luaScript   *redis.Script
}

// Lua脚本：原子性锁定座位
const lockSeatLuaScript = `
local lockKey = KEYS[1]
local userId = ARGV[1]
local ttl = tonumber(ARGV[2])

local currentHolder = redis.call('GET', lockKey)

if currentHolder then
    if currentHolder == userId then
        redis.call('EXPIRE', lockKey, ttl)
        return 1
    else
        return 0
    end
else
    local result = redis.call('SET', lockKey, userId, 'NX', 'EX', ttl)
    if result then
        return 1
    else
        return 0
    end
end
`

// NewSeatHandler 创建座位处理器
func NewSeatHandler(redisClient *redis.Client, amqpChannel *amqp.Channel) *SeatHandler {
	return &SeatHandler{
		redisClient: redisClient,
		amqpChannel: amqpChannel,
		luaScript:   redis.NewScript(lockSeatLuaScript),
	}
}

// LockSeat 处理座位锁定请求
// POST /api/lock_seat
func (h *SeatHandler) LockSeat(c *gin.Context) {
	// 1. 从JWT中获取用户ID（在中间件中已验证）
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, LockSeatResponse{
			Success: false,
			Message: "Unauthorized",
		})
		return
	}

	// 2. 解析请求体
	var req LockSeatRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, LockSeatResponse{
			Success: false,
			Message: "Invalid request: " + err.Error(),
		})
		return
	}

	// 3. 构建Redis锁定键
	// 格式: event:{eventId}:seat:{row}:{col}:lock
	lockKey := fmt.Sprintf("event:%d:seat:%d:%d:lock", req.EventID, req.Row, req.Col)
	userIDStr := fmt.Sprintf("%d", userID.(int64))

	// 4. 执行Lua脚本进行原子锁定
	// TTL设置为900秒（15分钟）用于支付超时
	ctx := context.Background()
	result, err := h.luaScript.Run(ctx, h.redisClient, []string{lockKey}, userIDStr, 900).Int()

	if err != nil {
		log.Printf("Redis Lua script error: %v", err)
		c.JSON(http.StatusInternalServerError, LockSeatResponse{
			Success: false,
			Message: "System error, please try again",
		})
		return
	}

	// 5. 处理锁定结果
	if result == 0 {
		// 座位已被其他用户锁定
		c.JSON(http.StatusConflict, LockSeatResponse{
			Success: false,
			Message: "Seat already taken",
		})
		return
	}

	// 6. 锁定成功，发送消息到RabbitMQ
	message := SeatMessage{
		UserID:    userID.(int64),
		EventID:   req.EventID,
		Row:       req.Row,
		Col:       req.Col,
		Timestamp: time.Now(),
	}

	messageBody, err := json.Marshal(message)
	if err != nil {
		// 消息序列化失败，需要回滚Redis锁
		h.redisClient.Del(ctx, lockKey)
		log.Printf("Message marshal error: %v", err)
		c.JSON(http.StatusInternalServerError, LockSeatResponse{
			Success: false,
			Message: "System error, please try again",
		})
		return
	}

	// 发布消息到RabbitMQ
	err = h.amqpChannel.Publish(
		"",              // exchange（使用默认交换机）
		"seat_orders",   // routing key（队列名）
		false,           // mandatory
		false,           // immediate
		amqp.Publishing{
			ContentType:  "application/json",
			Body:         messageBody,
			DeliveryMode: amqp.Persistent, // 消息持久化
		},
	)

	if err != nil {
		// 消息发送失败，回滚Redis锁
		h.redisClient.Del(ctx, lockKey)
		log.Printf("RabbitMQ publish error: %v", err)
		c.JSON(http.StatusInternalServerError, LockSeatResponse{
			Success: false,
			Message: "System error, please try again",
		})
		return
	}

	// 7. 返回成功，告知用户正在排队处理
	c.JSON(http.StatusOK, LockSeatResponse{
		Success: true,
		Message: "Seat locked successfully, processing order...",
	})
}

// GetSeatStatus 获取座位状态（用于前端轮询）
// GET /api/seats/:event_id
func (h *SeatHandler) GetSeatStatus(c *gin.Context) {
	eventID := c.Param("event_id")

	// 从Redis获取所有座位状态
	ctx := context.Background()
	pattern := fmt.Sprintf("event:%s:seat:*:lock", eventID)

	var lockedSeats []map[string]int
	var cursor uint64

	for {
		keys, nextCursor, err := h.redisClient.Scan(ctx, cursor, pattern, 100).Result()
		if err != nil {
			log.Printf("Redis scan error: %v", err)
			break
		}

		for _, key := range keys {
			var row, col int
			// 解析 key: event:{id}:seat:{row}:{col}:lock
			fmt.Sscanf(key, "event:"+eventID+":seat:%d:%d:lock", &row, &col)
			lockedSeats = append(lockedSeats, map[string]int{
				"row": row,
				"col": col,
			})
		}

		cursor = nextCursor
		if cursor == 0 {
			break
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"event_id":     eventID,
		"locked_seats": lockedSeats,
	})
}

// ReleaseSeat 释放座位锁定（用户取消或超时）
func (h *SeatHandler) ReleaseSeat(c *gin.Context) {
	userID, _ := c.Get("user_id")

	var req LockSeatRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	lockKey := fmt.Sprintf("event:%d:seat:%d:%d:lock", req.EventID, req.Row, req.Col)
	ctx := context.Background()

	// 只有锁定者才能释放
	currentHolder, err := h.redisClient.Get(ctx, lockKey).Result()
	if err == redis.Nil {
		c.JSON(http.StatusOK, gin.H{"message": "Seat already released"})
		return
	}

	if currentHolder != fmt.Sprintf("%d", userID.(int64)) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Not authorized to release this seat"})
		return
	}

	h.redisClient.Del(ctx, lockKey)
	c.JSON(http.StatusOK, gin.H{"message": "Seat released successfully"})
}
