# Changelog

All notable changes to TitanTicket will be documented in this file.

## [0.1.0] - 2024-01-XX - Initial Implementation

### Added

#### Documentation
- `PROJECT_STATUS.md` - Project architecture and progress tracking
- `CHANGELOG.md` - Version history

#### Database
- `db/schema.sql` - MySQL schema with events, seats, orders tables
  - Optimistic locking via `version` column
  - Composite indexes for query optimization

#### Go Gateway
- `gateway/main.go` - Application entry point
- `gateway/go.mod` - Go module definition
- `gateway/config/config.go` - Configuration management
- `gateway/handlers/seat_handler.go` - Seat locking API
- `gateway/lua/lock_seat.lua` - Atomic Redis locking script

#### Java Core Service
- `core/pom.xml` - Maven dependencies
- `core/src/main/resources/application.yml` - Spring configuration
- `core/src/main/java/com/titanticket/TitanTicketApplication.java` - Main class
- `core/src/main/java/com/titanticket/entity/` - JPA entities
- `core/src/main/java/com/titanticket/mapper/` - MyBatis mappers
- `core/src/main/java/com/titanticket/consumer/OrderConsumer.java` - RabbitMQ consumer
- `core/src/main/java/com/titanticket/service/OrderService.java` - Business logic
- `core/src/main/java/com/titanticket/config/` - Configuration classes

#### React Frontend
- `frontend/package.json` - Dependencies
- `frontend/vite.config.ts` - Vite configuration
- `frontend/tsconfig.json` - TypeScript configuration
- `frontend/src/components/SeatMap/SeatCanvas.tsx` - Canvas seat renderer
- `frontend/src/hooks/useBooking.ts` - Booking state management
- `frontend/src/hooks/useInterval.ts` - Polling utility
- `frontend/src/pages/BookingPage.tsx` - Main booking page
- `frontend/src/types/index.ts` - TypeScript definitions
- `frontend/src/api/booking.ts` - API client

#### Infrastructure
- `docker-compose.yml` - Service orchestration

### Technical Notes

#### Concurrency Handling Flow
1. User clicks seat → Frontend sends POST to Go gateway
2. Go gateway executes Lua script → Atomic Redis lock
3. If locked → Push message to RabbitMQ
4. Java consumer processes → MySQL transaction with optimistic lock
5. Frontend polls for result

#### Redis Key Pattern
- `event:{eventId}:seats` (Hash) - All seats for an event
- `event:{eventId}:seat:{row}:{col}:lock` (String) - Individual lock with TTL

#### Security Considerations
- Token validation at gateway
- Rate limiting per user
- Input sanitization
