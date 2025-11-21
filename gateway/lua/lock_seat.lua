--[[
    TitanTicket - Seat Locking Lua Script
    原子性抢占座位脚本

    功能：
    1. 检查座位是否已被占用
    2. 如果未占用，设置锁定标记和过期时间
    3. 返回操作结果

    KEYS[1] = event:{eventId}:seat:{row}:{col}:lock
    ARGV[1] = userId
    ARGV[2] = TTL (seconds, 通常为900秒=15分钟)

    返回值：
    1 = 锁定成功
    0 = 座位已被占用
    -1 = 参数错误
--]]

-- 参数验证
if not KEYS[1] or not ARGV[1] or not ARGV[2] then
    return -1
end

local lockKey = KEYS[1]
local userId = ARGV[1]
local ttl = tonumber(ARGV[2])

-- 检查座位是否已被锁定
local currentHolder = redis.call('GET', lockKey)

if currentHolder then
    -- 座位已被占用
    -- 检查是否是同一用户重复请求（幂等处理）
    if currentHolder == userId then
        -- 同一用户，刷新过期时间并返回成功
        redis.call('EXPIRE', lockKey, ttl)
        return 1
    else
        -- 其他用户已锁定
        return 0
    end
else
    -- 座位未被占用，执行锁定
    -- 使用 SET NX EX 保证原子性
    local result = redis.call('SET', lockKey, userId, 'NX', 'EX', ttl)

    if result then
        return 1
    else
        -- 竞态条件：在检查和设置之间被其他请求抢占
        return 0
    end
end
