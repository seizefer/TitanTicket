# TitanTicket - Project Status

## Project Overview
**TitanTicket** is a distributed high-concurrency concert ticketing system focusing on "Exact Seat Selection" (精准选座) scenario.

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   React     │────▶│  Go Gateway │────▶│   Redis     │
│  Frontend   │     │   (Gin)     │     │  (Lua锁)    │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │  RabbitMQ   │
                    │   (削峰)    │
                    └──────┬──────┘
                           │
                           ▼
                    ┌─────────────┐     ┌─────────────┐
                    │ Spring Boot │────▶│   MySQL     │
                    │  Consumer   │     │ (乐观锁)    │
                    └─────────────┘     └─────────────┘
```

## Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | React 18 + TypeScript + Vite + Canvas | Seat map rendering |
| Gateway | Go + Gin + go-redis | High-concurrency traffic handling |
| Message Queue | RabbitMQ | Peak shaving, async processing |
| Cache | Redis 7 + Lua Scripts | Distributed locking |
| Core Service | Spring Boot 3 + MyBatis Plus | Business logic |
| Database | MySQL 8.0 | Data persistence |
| Orchestration | Docker Compose | Deployment |

## Implementation Progress

### Phase 1: Documentation & Planning
- [x] PROJECT_STATUS.md
- [x] CHANGELOG.md

### Phase 2: Database Design
- [x] `events` table
- [x] `seats` table (with optimistic lock)
- [x] `orders` table
- [x] Index optimization

### Phase 3: Backend Implementation
- [x] Redis Lua script for atomic seat locking
- [x] Go gateway with Gin framework
- [x] RabbitMQ message producer
- [x] Java consumer with transaction handling

### Phase 4: Frontend Implementation
- [x] Canvas-based seat map (50x50 matrix)
- [x] Click coordinate mapping
- [x] Polling mechanism for order status
- [x] State management

### Phase 5: Infrastructure
- [x] Docker Compose configuration
- [x] Service networking
- [x] Environment variables

## Key Design Decisions

### 1. Redis Data Structure
Using Hash: `event:{eventId}:seats`
- Field: `{row}:{col}`
- Value: `{userId}:{timestamp}`
- Advantage: O(1) lookup, memory efficient

### 2. Seat Locking Strategy
- TTL: 15 minutes (for payment timeout)
- Lua script ensures atomicity
- Automatic cleanup on expiry

### 3. Optimistic Locking
- `version` field in `seats` table
- Prevents lost updates
- Rollback Redis on DB failure

## Performance Targets
- Support 10,000+ concurrent seat selections
- Response time < 100ms for seat locking
- Throughput: 5,000 TPS at gateway layer

## Directory Structure
```
TitanTicket/
├── PROJECT_STATUS.md
├── CHANGELOG.md
├── docker-compose.yml
├── db/
│   └── schema.sql
├── gateway/                    # Go Service
│   ├── main.go
│   ├── go.mod
│   ├── config/
│   ├── handlers/
│   └── lua/
├── core/                       # Java Service
│   ├── pom.xml
│   └── src/main/java/
└── frontend/                   # React App
    ├── package.json
    └── src/
```
