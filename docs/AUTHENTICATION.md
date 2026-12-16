# Authentication and authorization

Authentication is implemented by the Express API in `server/src/controllers/auth.controller.js` and `server/src/middleware/authenticate.js`. The React client restores the signed-in user from `/api/auth/me`, provides registration and login forms, and sends authenticated requests with cookies.

## Registration and login

- Registration accepts only `name`, `email`, and `password`. Names must be 2–100 characters; emails are trimmed and lowercased; passwords must be at least 8 characters and at most 72 UTF-8 bytes.
- New accounts receive the `employee` role. Registration rejects supplied role fields.
- Login accepts only `email` and `password`, and returns the same generic invalid-credentials message for unknown users and incorrect passwords.
- Registration is limited to 5 attempts and login to 10 attempts per 15 minutes per rate-limit key.
- Both endpoints and logout require an `Origin` exactly equal to `CLIENT_URL`.
- Passwords are hashed with bcrypt cost 12 and are excluded from normal query and serialized output.

## Session cookie

Successful registration and login issue a JWT in the `pulseops_token` cookie. The token uses HS256, contains the user ID as `sub`, and expires after 15 minutes. The cookie is HttpOnly, SameSite=Lax, scoped to `/`, and marked Secure when `NODE_ENV=production`. Logout clears the cookie with matching options.

`JWT_SECRET` must be at least 32 characters. Keep it private and use a strong randomly generated value. Set `CLIENT_URL` to the exact browser origin, including port, because both CORS and the auth Origin check use an exact match.

## Authorization

- `GET /api/auth/me` requires a valid, unexpired token and an existing user.
- Every `/api/tasks` route requires authentication.
- Admins can access all tasks.
- Managers and employees can access tasks they created or are assigned to; the manager role does not currently receive broader task permissions.
- Team membership and roles are not managed by current API routes.

## Current limitations

There are no refresh tokens, password-reset routes, or user/role administration routes. The registration/login screens are client-side forms backed by the API; role management is not exposed.
