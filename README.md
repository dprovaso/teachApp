# Teach App (Phase 0 Foundation)

This repository contains the Phase 0 foundations for a FERPA-aligned teaching platform.

## What is implemented

- Monorepo workspace (`apps/api`, `apps/web`)
- Local infrastructure via Docker Compose:
  - PostgreSQL
  - Redis
  - MinIO (S3-compatible storage)
  - Mailhog (local SMTP capture)
- API foundation (Fastify + Prisma):
  - Organization onboarding
  - Email magic-link authentication (dev token flow)
  - Course creation and course membership listing
  - Course/user invite creation + acceptance flow
  - Audit log writes for sensitive operations
- Web shell (Vite + React):
  - Login token request + verification
  - Organization creation
  - Course creation

## Quick start

1. Copy environment variables:

```bash
cp .env.example .env
```

2. Start local infra:

```bash
docker compose up -d
```

3. Install dependencies:

```bash
pnpm install
```

4. Generate Prisma client and run migrations:

```bash
pnpm --filter @teach/api prisma:generate
pnpm --filter @teach/api prisma:migrate --name init
```

5. Start apps:

```bash
pnpm dev:api
pnpm dev:web
```

## Local URLs

- Web app: `http://localhost:5173`
- API: `http://localhost:4000/v1`
- Mailhog UI: `http://localhost:8025`
- MinIO console: `http://localhost:9001`

## Phase 0 validation flow

1. In the web app, request a magic link for an instructor email.
2. Copy the returned dev token and verify login.
3. Create an organization.
4. Create a course.
5. Optionally, test invites through API endpoints:
   - `POST /v1/invites` with auth bearer token
   - `POST /v1/invites/accept` with invite token and email

## Notes

- The dev auth flow currently returns a token in API response for rapid local testing. Replace with real SMTP delivery before non-local deployment.
- Redis/MinIO are provisioned for upcoming real-time attendance and homework image upload phases.
- This is a foundation build; attendance/polls/homework workflows are intentionally not implemented yet.
