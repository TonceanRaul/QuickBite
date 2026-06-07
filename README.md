# QuickBite — event-driven food delivery (core saga)

A runnable slice of a real-world AWS-style microservice architecture, built to run locally with one command. Three Spring Boot 3.2 services communicate over Kafka in an orchestrated saga, sit behind an API gateway, authenticate with JWTs from Keycloak, and each own a Postgres database.

```
Client ──► Gateway (8080) ──► Order service (8081) ──┐
           (JWT validate)      REST + saga orchestrator │ order.placed
                                                         ▼
                                              Kafka  ◄──────────────┐
                                                │ order.placed       │
                                                ▼                    │
                                       Payment service (8082)        │
                                       charge → settled / failed ────┘
                                                │ payment.settled
                                                ▼
                                       Delivery service (8083)
                                       assign driver → driver.assigned
```

| Local component        | Maps to in AWS                    |
|------------------------|-----------------------------------|
| Spring Cloud Gateway   | API Gateway + Application LB      |
| Keycloak               | Cognito                           |
| Kafka (KRaft, Docker)  | Amazon MSK                        |
| Postgres per service   | Aurora / DynamoDB                 |
| `docker compose`       | ECS Fargate task definitions      |

## Prerequisites

- Docker + Docker Compose v2 (`docker compose version`)
- JDK 21 (only if you want to run tests or services outside Docker — the containers build themselves)
- `curl` and `jq` (optional, for the manual walkthrough)

That's it. You do **not** need Gradle installed — the wrapper (`./gradlew`) is included.

## Run everything

```bash
docker compose up --build
```

First build pulls images and compiles all four services (a few minutes). When it settles you'll have:

- Gateway        → http://localhost:8080
- Order service  → http://localhost:8081
- Payment service→ http://localhost:8082 (no REST surface — event consumer)
- Delivery service→ http://localhost:8083 (no REST surface — event consumer)
- Keycloak       → http://localhost:8088 (admin/admin)
- Kafka          → localhost:9092

Tear down (and wipe data):
```bash
docker compose down -v
```

## Manual end-to-end walkthrough

### 1. Get a token
```bash
export TOKEN=$(./scripts/token.sh)
echo "$TOKEN" | cut -c1-40   # sanity check: should print the start of a JWT
```

### 2. Place an order that will SUCCEED (total ≤ 200)
```bash
curl -s -X POST http://localhost:8080/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "restaurantId": "rest-42",
    "items": [
      { "menuItemId": "m1", "name": "Margherita", "quantity": 2, "unitPrice": 30.00 }
    ]
  }' | jq
```
Note the returned `id`. Then poll it:
```bash
export OID=<paste-id>
curl -s http://localhost:8080/api/orders/$OID -H "Authorization: Bearer $TOKEN" | jq '.status, .driverName'
```
Within a second or two the status walks: `PENDING → CONFIRMED → OUT_FOR_DELIVERY`, and `driverName` gets populated. That's payment settling and delivery assigning a driver, all over Kafka.

### 3. Place an order that will be DECLINED (total > 200) — the compensation path
```bash
curl -s -X POST http://localhost:8080/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "restaurantId": "rest-42",
    "items": [
      { "menuItemId": "m9", "name": "Banquet", "quantity": 1, "unitPrice": 250.00 }
    ]
  }' | jq -r .id
```
Poll that id — it goes `PENDING → CANCELLED`, with a `cancelReason`. The payment service declined the charge (over the €200 simulated limit) and emitted `payment.failed`, which the order service consumed to compensate.

### 4. Verify auth is real
```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/orders/$OID
# 401 — no token, rejected at the gateway
```

### 5. Watch the events flow (optional)
```bash
docker exec -it quickbite-kafka \
  kafka-console-consumer --bootstrap-server localhost:9092 \
  --topic payment.settled --from-beginning
```

## Running the tests

Each service has its own tests. From the repo root:

```bash
# Fast unit tests only (no Docker needed) — state machine + payment logic
./gradlew :order-service:test --tests '*StateMachineTest'
./gradlew :payment-service:test

# Full integration test — spins up real Kafka + Postgres via Testcontainers.
# Requires Docker running. Proves the saga end-to-end including compensation.
./gradlew :order-service:test --tests '*OrderSagaIntegrationTest'

# Everything
./gradlew test
```

### What each test covers

| Test | Type | Proves |
|------|------|--------|
| `OrderStateMachineTest` | unit | Saga guards: duplicate `payment.settled` is idempotent; `driver.assigned` before confirmation is ignored; cancel only works pre-delivery |
| `PaymentServiceTest` | unit (mocked) | Charges ≤ limit emit `payment.settled`; over limit emit `payment.failed`; already-seen orders are skipped |
| `OrderSagaIntegrationTest` | integration (Testcontainers) | Real Kafka round-trip: happy path reaches `OUT_FOR_DELIVERY`; failed payment reaches `CANCELLED` |

Testcontainers manages the Docker lifecycle automatically — it starts Kafka and Postgres before the test and tears them down after. Your `docker compose` stack does **not** need to be running for tests; they're isolated.

## Running a single service outside Docker (for fast iteration)

Bring up just the infra:
```bash
docker compose up kafka keycloak order-db payment-db delivery-db
```
Then run a service from your IDE or:
```bash
./gradlew :order-service:bootRun
```
The default `application.yml` points at `localhost` ports that match the compose mappings (Kafka `9092`, order-db `5433`, Keycloak `8088`), so it just works.

## Design notes worth knowing

- **Idempotency everywhere.** Payment and Delivery key off `orderId` with a unique constraint and an existence check, so a redelivered Kafka message can't double-charge or double-dispatch. The order state machine only advances on valid transitions.
- **Ordering.** Every event is keyed by `orderId`, so all events for one order land on the same Kafka partition and are processed in order.
- **Poison-message safety.** Consumers use `ErrorHandlingDeserializer`, so one malformed message logs and skips instead of wedging the listener.
- **Events published after commit.** The order is persisted before `order.placed` is sent, so we never advertise an order that failed to save.
- **Payment/Delivery have no REST API** — they're pure consumers, which is the correct shape. Only the Order service is user-facing.

## What's deliberately simplified (and how prod differs)

- The payment "gateway" is a threshold rule, not Stripe. Swap `PaymentService.process` for a real PSP call.
- `ddl-auto: update` creates schemas for convenience. Use Flyway/Liquibase migrations in prod.
- Publishing after commit is a pragmatic choice; for exactly-once guarantees use the transactional outbox pattern (an `outbox` table polled by Debezium/CDC into MSK).
- Single Kafka broker, replication factor 1. MSK runs 3 brokers across AZs with RF=3.
