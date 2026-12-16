# Architecture

## Current implementation

PulseOps is split into two independently installed applications. The React client is a Vite single-page task dashboard. It calls the Express API with cookie credentials; the server connects to MongoDB through Mongoose.

```mermaid
flowchart LR
  Browser["Browser"]
  Client["React 19 / Vite task dashboard<br/>client/"]
  API["Express API<br/>server/"]
  Auth["Auth routes and middleware"]
  Tasks["Task routes and ownership checks"]
  Models["Mongoose models"]
  Mongo[("MongoDB")]

  Browser --> Client
  Client -->|"fetch, credentials: include"| API
  API --> Auth
  API --> Tasks
  Auth --> Models
  Tasks --> Models
  Models --> Mongo
```

The browser app in `client/src/App.jsx` restores the current session, signs users in or registers them, and displays API-backed task counts and tasks. `client/src/api.js` sends cookies with requests; Vite's `VITE_API_URL` defaults to `http://localhost:5000/api`.

## Request and startup flow

- `server/src/app.js` configures Helmet, CORS with credentials for the exact `CLIENT_URL`, a 100 KB JSON body limit, cookie parsing, request logging, health/auth/task routes, and JSON error handling.
- `server/src/server.js` starts HTTP listening independently of MongoDB. Failed connections are retried with capped exponential backoff; retries stop during shutdown.
- `GET /api/health` and `/api/health/live` report liveness. `/api/health/ready` returns 503 until MongoDB is connected.
- Database-dependent auth and task requests return 503 while MongoDB is unavailable; logout remains available to clear the auth cookie.
- The task router authenticates all task endpoints. Non-admin users can access only tasks they created or are assigned to; admins can access any task.
- User and task data are persisted through Mongoose. Team and Activity schemas exist, but no routes or controllers currently expose those models.

## Directory map

```text
client/
  src/App.jsx
  src/api.js
  src/App.css
  src/index.css
  src/main.jsx
  package.json
server/
  src/app.js
  src/server.js
  src/config/
  src/controllers/
  src/middleware/
  src/models/
  src/routes/
  src/utils/
  test/
  package.json
docs/
```

See [API documentation](API_DOCUMENTATION.md), [database schema](DATABASE_SCHEMA.md), and [setup guide](SETUP_GUIDE.md) for operational details.
