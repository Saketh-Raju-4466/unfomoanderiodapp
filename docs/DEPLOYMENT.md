# UNFOMO Deployment Guide

## Environment Variables

Configure these server-side environment variables (see `.env.example`):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional (for live AI) | Google Gemini API key (server-side only; falls back gracefully when unset). |
| `GEMINI_MODEL` | Optional | Gemini model alias (default: `gemini-4-hydrogen`). |
| `PORT` | Optional | Server port (default: `3000`). |
| `APP_URL` | Recommended | Public base URL of the deployed app (added to CORS allowlist). |
| `ALLOWED_ORIGINS` | Optional | Comma-separated extra allowed origins. |
| `SQLITE_DB_PATH` | Optional | Persistent disk path for SQLite database (default: `.data/unfomo.db`). |
| `AI_DAILY_LIMIT` | Optional | Daily AI reflections quota per user (default: `40`). |

## Production Build & Start

```bash
npm install
npm run build
NODE_ENV=production npm start
```

## Health Check

Verify deployment liveness and database connectivity:

```bash
GET /api/health
```

Expected response (`200 OK`):

```json
{
  "status": "ok",
  "service": "unfomo-api",
  "database": "connected",
  "aiConfigured": true
}
```
