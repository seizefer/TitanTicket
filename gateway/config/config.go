// gateway/config/config.go
// 配置管理模块

package config

import (
	"os"
)

type Config struct {
	ServerPort   string
	RedisAddr    string
	RedisPassword string
	RabbitMQURL  string
	JWTSecret    string
}

// Load 从环境变量加载配置
func Load() *Config {
	return &Config{
		ServerPort:   getEnv("SERVER_PORT", "8080"),
		RedisAddr:    getEnv("REDIS_ADDR", "localhost:6379"),
		RedisPassword: getEnv("REDIS_PASSWORD", ""),
		RabbitMQURL:  getEnv("RABBITMQ_URL", "amqp://guest:guest@localhost:5672/"),
		JWTSecret:    getEnv("JWT_SECRET", "titanticket-secret-key"),
	}
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}
