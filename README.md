# TitanTicket

A distributed high-concurrency concert ticketing system with exact seat selection.

## Architecture

```
Frontend (React) → Go Gateway → Redis (Lua Lock) → RabbitMQ → Spring Boot → MySQL
```

## Quick Start

```bash
# Start all services
docker-compose up -d

# Access services
# - Frontend: http://localhost:3000
# - Gateway: http://localhost:8080
# - Core API: http://localhost:8081
# - RabbitMQ: http://localhost:15672 (guest/guest)
```

## Project Structure

```
TitanTicket/
├── db/                 # Database schemas
├── gateway/            # Go service (Gin)
├── core/               # Java service (Spring Boot)
├── frontend/           # React app
└── docker-compose.yml
```

## Key Features

- Canvas-based seat map (50x50 = 2,500 seats)
- Redis Lua script for atomic seat locking
- Optimistic locking in MySQL
- RabbitMQ for async processing

## API Endpoints

**Gateway (Go)**
- `POST /api/lock_seat` - Lock a seat
- `GET /api/seats/:event_id` - Get locked seats

**Core (Java)**
- `GET /api/order/status` - Check order status
- `GET /api/order/seats/:event_id` - Get all seats
