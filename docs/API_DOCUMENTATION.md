# API documentation

The API is served by Express on `PORT` (default `5000`). JSON endpoints are prefixed with `/api`. The React dashboard calls the auth and task endpoints with cookie credentials.

## Common behavior

- JSON request bodies are limited to 100 KB.
- CORS allows the exact origin configured by `CLIENT_URL` and credentials.
- Authentication uses the `pulseops_token` HttpOnly cookie. Send cookies with cross-origin requests using credentials.
- The error handler returns `{ "error": { "message": "..." } }`. Common statuses are `400` invalid input, `401` unauthenticated, `403` forbidden, `404` not found, and `409` duplicate record.
- `GET /api/health` and `GET /api/health/live` return HTTP 200 with `{ "status": "ok" }`; they are liveness checks.
- `GET /api/health/ready` returns `200 { "status": "ready" }` only while MongoDB is connected, otherwise `503 { "status": "not_ready" }`.
- Database-dependent auth and task requests return `503` with `{ "error": { "message": "Database unavailable" } }` while MongoDB is disconnected. Login/registration validate request data first; logout remains available so clients can clear a session.

## Health

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | `200 { "status": "ok" }` |
| `GET` | `/api/health/live` | Public | `200 { "status": "ok" }` |
| `GET` | `/api/health/ready` | Public | `200 { "status": "ready" }` or `503 { "status": "not_ready" }` |

## Authentication

| Method | Path | Access | Result |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public; exact allowed Origin required; 5 attempts per 15 minutes | `201 { "user": ... }`; sets auth cookie |
| `POST` | `/api/auth/login` | Public; exact allowed Origin required; 10 attempts per 15 minutes | `200 { "user": ... }`; sets auth cookie |
| `POST` | `/api/auth/logout` | Exact allowed Origin required | `204`; clears auth cookie |
| `GET` | `/api/auth/me` | Authenticated | `200 { "user": ... }` |

Registration accepts only `name`, `email`, and `password`; new accounts receive the `employee` role. Login accepts only `email` and `password`. See [authentication details](AUTHENTICATION.md) for validation and cookie behavior.

## Tasks

All task routes require authentication. Admin users can access every task. Other users can access tasks they created or are assigned to.

| Method | Path | Result |
| --- | --- | --- |
| `GET` | `/api/tasks` | `200 { "tasks": [...] }`; admins receive all tasks, other users receive their created or assigned tasks |
| `POST` | `/api/tasks` | `201 { "task": ... }` |
| `GET` | `/api/tasks/:id` | `200 { "task": ... }` when the caller can access it |
| `PATCH` | `/api/tasks/:id` | `200 { "task": ... }` after updating allowed fields |
| `DELETE` | `/api/tasks/:id` | `204` after deletion |

Create requires `title`. Create and patch accept only `title`, `description`, `status`, `priority`, and `dueDate`. Supported statuses are `todo`, `in-progress`, and `completed`; priorities are `low`, `medium`, and `high`. The API does not currently accept `assignedTo`, `team`, or `createdBy` from request bodies, even though related fields exist in the database schema.

Example create request:

```json
{
  "title": "Prepare release",
  "description": "Review the release checklist",
  "status": "todo",
  "priority": "medium",
  "dueDate": "2026-12-30"
}
```

Task IDs must be valid MongoDB ObjectIds. A missing or inaccessible task returns the same `404` response so task existence is not disclosed. Invalid IDs return `400`.

## Not currently exposed

There are no API routes for teams or activity records, and no user-management, password-reset, or role-management endpoints in the current route files.
