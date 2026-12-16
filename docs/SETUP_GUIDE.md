# Setup guide

## Requirements

- Node.js 22 or newer (the server package declares `>=22`).
- npm.
- MongoDB reachable by the server for persisted API operations.

The client and server are separate npm projects; there is no root package manifest or root-level npm command.

## Configure the server

In PowerShell, from the repository root:

```powershell
Copy-Item server\.env.example server\.env
```

Edit `server/.env` and replace the sample values. Do not commit `.env` files.

| Variable | Required | Meaning |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000`; must be an integer from 1 to 65535 |
| `MONGO_URI` | Yes | MongoDB connection URI used by the API |
| `MONGO_TEST_URI` | No | Separate test database URI used by Mongo-backed integration tests |
| `CLIENT_URL` | Yes | Exact client origin allowed by CORS and auth Origin checks; sample is `http://localhost:5173` |
| `JWT_SECRET` | Yes | JWT signing secret of at least 32 characters |
| `NODE_ENV` | No | Set to `production` to enable the auth cookie's Secure flag |

`MONGO_TEST_URI` must point to a database with `test` in its database name and must differ from `MONGO_URI`. The integration tests delete all User documents in that test database before and after running. Use only a disposable database.

The client uses `VITE_API_URL` as its API base URL, defaulting to `http://localhost:5000/api`. If you change it, include the `/api` path. Set `CLIENT_URL` to the exact client origin, including port, to match CORS and authentication Origin validation.

## Install and start

Run each app in a separate terminal from the repository root:

```powershell
# API
Set-Location server
npm ci
npm run dev
```

```powershell
# Client
Set-Location client
npm ci
npm run dev
```

The API loads configuration from its environment and listens on `PORT` (default `5000`). It starts listening even if MongoDB is unavailable and retries the database connection every 10 seconds. The client uses Vite's default port `5173`. If Vite chooses another port, update `CLIENT_URL` and restart the API.

Liveness is available at `http://localhost:5000/api/health` (also `/api/health/live`). Readiness is available at `http://localhost:5000/api/health/ready` and returns 503 until MongoDB is connected. The API stays up and retries MongoDB connections with capped exponential backoff. The dashboard client uses the API for authentication and task management.

## Available commands

Run client commands from `client/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Create production files in `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

Run server commands from `server/`:

| Command | Purpose |
| --- | --- |
| `npm start` | Start the API |
| `npm run dev` | Start the API with Nodemon |
| `npm test` | Run Node's test runner |

When `MONGO_TEST_URI` is unset, the Mongo-backed integration tests are skipped; unit tests still run. When it is configured, ensure it refers only to a disposable database as described above.
