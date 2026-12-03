# UNFOMO Architecture

## System Overview

UNFOMO runs as a cohesive full-stack TypeScript application:

- **Frontend (`src/`)**: React 19 + Vite + Tailwind CSS + React Router + Recharts + Lucide icons.
- **Backend (`server/`, `server.ts`)**: Express REST API mounted alongside Vite dev middleware in development and serving the compiled `dist/` bundle in production on port `3000`.
- **Database (`server/db/database.ts`)**: Relational SQLite database (`better-sqlite3` with WAL mode and `PRAGMA foreign_keys = ON`) implementing all 16+ domain tables with foreign keys and query indexes.
- **AI Layer (`server/ai/geminiService.ts`)**: Dedicated server-side `@google/genai` service (defaulting to `gemini-4-hydrogen`, configurable via `GEMINI_MODEL`) with structured JSON schemas, per-user daily quotas, crisis keyword safety routing, and deterministic offline fallbacks.

## Behavioural Process Mapping

1. **TRIGGER**: FOMO Detector (`/detector`), Emotional Check-in (`/checkins`), Digital Wellness (`/wellness`).
2. **UNDERSTAND**: Trigger frequency breakdown, Analytics (`/analytics`), Weekly Observed Patterns.
3. **CHALLENGE**: Interactive AI Reality Check (`/detector`) and AI Companion (`/companion`).
4. **ACT**: 3-Minute Emergency Reset (`/emergency`), JOMO Mode (`/jomo`), Personal Goal Milestones (`/journey`).
5. **REFLECT**: Private Journal (`/journal`), Personal Achievements (`/journey`), Weekly Insights (`/analytics`).

## Resilient AI & Offline Behaviour

- Gemini API calls execute exclusively on the server using `process.env.GEMINI_API_KEY`.
- If Gemini is unconfigured, unreachable, or rate-limited, UNFOMO transparently returns `aiUnavailable: true` alongside a structured deterministic fallback and clearly labels the output in the UI.
- The 3-Minute Emergency Reset requires zero external AI requests.
