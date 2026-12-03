# UNFOMO — Your life. Your pace. Your journey.

UNFOMO is a full-stack behavioural wellness web application designed to help people recognise, understand, and gently overcome Fear Of Missing Out (FOMO) across career, education, lifestyle, financial, friendship, and social media triggers.

Core behavioural flow: **TRIGGER → UNDERSTAND → CHALLENGE → ACT → REFLECT**

## Features Included

- **Authentication & Privacy**: Registration, login, logout, password reset flow, profile management, optional onboarding, personal JSON data export, and permanent account deletion.
- **Dashboard**: Real-time summary built strictly from your own database records (no fabricated metrics or synthetic achievements).
- **FOMO Detector & AI Reality Check**: Record triggers across 10 categories (manual or AI-assisted), track trigger frequency, and examine thoughts with structured fact-vs-assumption reframing (powered by Gemini with deterministic offline fallback).
- **AI Companion**: Persistent multi-thread reflection chat with explicit per-thread context consent, daily AI usage quotas, non-clinical boundaries, and crisis safety routing.
- **Daily Emotional Check-in**: Multiple entries per day without overwriting, edit/delete, calendar view, and 7-day summaries.
- **Private Journal**: Full CRUD, search, category/date filters, gratitude lists, and explicit opt-in per-entry AI reflection.
- **My Journey**: Personal goals, milestones, and achievements with zero public leaderboards or social rankings.
- **JOMO Mode**: Curated daily and weekly offline activities with guilt-free skipping and reflection logging.
- **3-Minute Emergency Reset**: Guided 6-step grounding session (trigger naming, 4–4–6 paced breathing, facts vs. assumptions, circle of control, one manageable next step, intensity re-rating) that works completely without AI.
- **Weekly Insights & Analytics**: 7 Recharts visualisations over Weekly, Monthly, or Custom date ranges plus on-demand weekly summaries separating observed records from AI interpretations.
- **Digital Wellness & Optional Reminders**: Manual social feed usage & digital break tracking and complete notification opt-out controls.

## Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

The app runs on `http://localhost:3000`. Local development works without requiring paid AI credentials—if `GEMINI_API_KEY` is omitted, UNFOMO automatically switches to transparent deterministic reflection fallbacks.

## Verification & Testing

```bash
npm test       # Runs the full API, auth, fallback, crisis safety, and user-isolation test suite
npm run lint   # TypeScript type-check
npm run build  # Production frontend bundle
```

## Documentation

- `docs/ARCHITECTURE.md` — Application architecture and AI fallback design
- `docs/DATABASE_SCHEMA.md` — Relational schema and PostgreSQL/Supabase migration reference
- `docs/SECURITY.md` — Authentication, CSRF, CORS, privacy boundaries, and external AI disclosure
- `docs/DEPLOYMENT.md` — Production build, health checks, and deployment notes
