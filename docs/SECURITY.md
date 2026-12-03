# UNFOMO Security & Privacy Controls

## Authentication & Session Security

- **Password Hashing**: Passwords are salted with 16 random bytes and hashed server-side via Node `crypto.scrypt`, verified with constant-time `crypto.timingSafeEqual`.
- **Sessions**: Opaque 32-byte random tokens are hashed with SHA-256 before database storage. Browser clients receive an `HttpOnly` cookie (`SameSite=None; Secure; Partitioned` over HTTPS) and hold the active token strictly in React memory—never in `localStorage` or `sessionStorage`.
- **CSRF & CORS**: Cookie-authenticated mutations require the `X-Requested-With: UNFOMO-Client` header or a matching same-origin `Origin` header. Wildcard CORS (`*`) is never used on authenticated routes.
- **Authorization & Isolation**: Every protected route verifies the active session via `requireAuth` and scopes every SQL `SELECT`, `UPDATE`, and `DELETE` query with `WHERE user_id = ?`.

## Input Validation, Rate Limiting & Logging

- Request payloads are validated with `zod` schemas and length-capped before reaching SQLite parameterized statements.
- Authentication and API endpoints apply `express-rate-limit` throttling.
- Request logging records only HTTP method, path, status code, and latency—never passwords, tokens, or emotional/journal content.

## External AI Data Disclosure

When `aiConsent` is enabled in Settings:
- **Sent to Google Gemini**: Only the explicit prompt submitted to AI Reality Check, AI Categorisation, AI Companion (including recent thread messages solely when `rememberContext` is enabled), or aggregated numeric counts for Weekly Insights.
- **Never sent automatically**: Private Journal entries remain strictly local unless the user clicks and confirms per-entry opt-in reflection.
- **Crisis Safety**: Messages expressing acute self-harm or crisis intent are intercepted locally and routed to emergency helpline resources.
