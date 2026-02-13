# Phase 0 Foundation Scope

## Goals

- Establish secure project scaffolding and local infrastructure.
- Implement baseline auth + onboarding + course primitives.
- Add auditable backend behavior and role-bearing membership model.

## Delivered components

### Data model (Prisma/PostgreSQL)

- `Organization`
- `User`
- `Course`
- `CourseMembership`
- `Invite`
- `MagicLinkToken`
- `AuditLog`

### API capabilities

- `POST /v1/onboarding/organization`
- `POST /v1/auth/request-magic-link`
- `POST /v1/auth/verify-magic-link`
- `POST /v1/courses` (auth required)
- `GET /v1/courses` (auth required)
- `POST /v1/invites` (auth required)
- `POST /v1/invites/accept`

### Frontend capabilities

- Instructor bootstrap flow for local testing:
  - login
  - organization setup
  - course creation

## FERPA-aligned baseline controls

- Course-scoped membership model for least privilege.
- Audit trail for critical auth/course/invite events.
- Minimal PII handling in baseline entities.
- Token hashing for magic links and invites.

## Next steps (Phase 1)

- Introduce `LiveSession` and `AttendanceCheckin` models.
- Add WebSocket presence updates for open attendance sessions.
- Add idempotent check-in endpoint and instructor live roster view.
