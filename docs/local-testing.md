# Local Testing Guide (Phase 0)

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker Desktop (or equivalent)

## Environment setup

```bash
cp .env.example .env
```

## Start infrastructure

```bash
docker compose up -d
```

Health checks:

- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- MinIO API: `localhost:9000`
- MinIO Console: `http://localhost:9001`
- Mailhog UI: `http://localhost:8025`

## Install and initialize app

```bash
pnpm install
pnpm --filter @teach/api prisma:generate
pnpm --filter @teach/api prisma:migrate --name init
```

## Run services

Terminal 1:

```bash
pnpm dev:api
```

Terminal 2:

```bash
pnpm dev:web
```

## Smoke test scenarios

### 1) Health endpoint

```bash
curl http://localhost:4000/v1/health
```

Expected response:

```json
{"status":"ok"}
```

### 2) Create organization

```bash
curl -X POST http://localhost:4000/v1/onboarding/organization \
  -H 'content-type: application/json' \
  -d '{"name":"Example University","slug":"example-u","ownerEmail":"instructor@example.edu"}'
```

### 3) Request and verify magic-link auth

```bash
curl -X POST http://localhost:4000/v1/auth/request-magic-link \
  -H 'content-type: application/json' \
  -d '{"email":"instructor@example.edu"}'
```

Copy `devToken` from response, then:

```bash
curl -X POST http://localhost:4000/v1/auth/verify-magic-link \
  -H 'content-type: application/json' \
  -d '{"email":"instructor@example.edu", "token":"REPLACE_WITH_DEV_TOKEN"}'
```

Copy `accessToken` from response.

### 4) Create a course

```bash
curl -X POST http://localhost:4000/v1/courses \
  -H 'content-type: application/json' \
  -H 'authorization: Bearer REPLACE_WITH_ACCESS_TOKEN' \
  -d '{"organizationId":"REPLACE_ORG_ID","code":"MATH-101","title":"Calculus I","term":"Spring 2026"}'
```

### 5) Verify audit logs exist

Use Prisma Studio to inspect `AuditLog` table:

```bash
pnpm --filter @teach/api prisma studio
```
