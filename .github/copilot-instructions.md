# PulseOps repository instructions

## Project structure

- `client/` is a React 19 + Vite task dashboard. Its API client lives in `client/src/api.js`; it sends the HttpOnly auth cookie with `credentials: 'include'`.
- `server/` is an Express 4 + Mongoose API with auth, task CRUD, database readiness checks, and MongoDB retry handling.
- `docs/` describes the current implementation. Team and activity schemas exist, but no routes or UI manage them.
- The client and server are separate npm projects with separate manifests and lockfiles. There is no root package manifest.

## Commands

Run client commands from `client/`:

- `npm run dev`
- `npm run lint`
- `npm run build`
- `npm run preview`

Run server commands from `server/`:

- `npm start`
- `npm run dev`
- `npm test`

Backend integration tests use `MONGO_TEST_URI` and may delete User documents in that database. Use only a disposable test database; do not run them against `MONGO_URI`.

## Implementation guidance

- Preserve the existing React/Vite and Express/Mongoose separation; do not add cross-project imports.
- Keep task request validation strict. Derive task ownership from the authenticated user and reuse existing task authorization rules.
- Keep client API requests cookie-authenticated and keep the API origin aligned with `CLIENT_URL`.
- Never read, print, commit, or modify real `.env` files. Use `server/.env.example` with placeholders for configuration documentation.
- Update the relevant `docs/` pages when routes, schemas, authentication, or startup behavior changes.
