# PulseOps client

The client is a React 19 single-page task dashboard built with Vite. It restores the signed-in user from the API, supports account registration and login, and provides task counts, filters, task creation, status updates, deletion, and sign-out.

The client calls the Express API with cookie credentials (`credentials: 'include'`). By default it uses `http://localhost:5000/api`; set `VITE_API_URL` at build/dev time to use a different API base URL, including the `/api` prefix. The API's `CLIENT_URL` must exactly match the browser origin, including its port.

## Development

Run commands from this directory:

```powershell
npm ci
npm run dev
```

Available scripts:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint |
| `npm run build` | Create the production bundle in `dist/` |
| `npm run preview` | Preview the production bundle |

The client has no separate test script. Backend setup, environment variables, API routes, and database behavior are documented in the repository-root README and `docs/`.
