# PulseOps

PulseOps currently contains a React/Vite task dashboard and a separate Express/Mongoose API. The client restores cookie-authenticated sessions and uses the API for authentication and task management. This documentation describes the implementation in this checkout, not planned features.

> **Screenshot:** A dashboard screenshot is not available yet.

## Repository layout

```text
client/                 React 19 + Vite client
  src/App.jsx            Authentication screens and task dashboard
  src/api.js             Cookie-authenticated API client
server/                 Express 4 + Mongoose API
  src/routes/            Authentication and task routes
  src/controllers/       Authentication and task handlers
  src/models/            User, Task, Team, and Activity schemas
  src/middleware/        Authentication, authorization, and validation
  test/                  Unit and MongoDB-backed auth tests
docs/                    Architecture, API, schema, auth, and setup guides
```

## Getting started

Use Node.js 22 or newer. Install and run the API and client in separate terminals. The API requires a reachable MongoDB instance and environment values; see [Setup guide](docs/SETUP_GUIDE.md).

```powershell
# Terminal 1
Set-Location server
npm ci
npm run dev

# Terminal 2
Set-Location client
npm ci
npm run dev
```

The client uses Vite's default port `5173`; the API listens on `5000` by default. If Vite selects another port, set the API's `CLIENT_URL` to the exact client origin before starting the API.

## What is implemented

- Cookie-authenticated React dashboard with session restoration, login/register, sign-out, task counts, filters, create, status updates, and deletion.
- Express health endpoint at `GET /api/health`.
- Registration, login, logout, and current-user routes using an HttpOnly JWT cookie.
- Authenticated task list, create, read, update, and delete endpoints with task ownership checks.
- Mongoose schemas for users, tasks, teams, and activity records. Team and activity schemas do not currently have API routes.

Team and activity schemas are present but do not yet have API routes or dashboard workflows. See the [API documentation](docs/API_DOCUMENTATION.md) for implemented endpoints and the [architecture overview](docs/ARCHITECTURE.md) for component boundaries.

## Development checks

Run client commands from `client/`:

```powershell
npm run lint
npm run build
npm run preview
```

Run backend tests from `server/`:

```powershell
npm test
```

The integration tests can connect to and clear user records from the configured test database. Use only a disposable database for `MONGO_TEST_URI`; details are in the [setup guide](docs/SETUP_GUIDE.md).

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API_DOCUMENTATION.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Authentication](docs/AUTHENTICATION.md)
- [Setup and verification](docs/SETUP_GUIDE.md)
