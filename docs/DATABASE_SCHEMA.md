# UNFOMO Database Schema

UNFOMO uses a normalized relational schema with foreign keys (`ON DELETE CASCADE`) and user-scoped composite indexes.

## Tables Implemented

1. `profiles` — Account identity, `scrypt` password hash, display name, AI consent flags, onboarding flag.
2. `sessions` — SHA-256 hashed opaque session tokens with expiration.
3. `password_reset_tokens` — SHA-256 hashed one-time 30-minute reset tokens.
4. `onboarding_responses` — Optional FOMO concerns, habits, goals, and preferred intervention style.
5. `emotional_checkins` — Multiple daily mood/intensity/comparison entries with triggers and notes.
6. `fomo_events` — Trigger descriptions, thoughts, emotions, 1–10 intensity, 10 categories, and categorisation method.
7. `journal_entries` — Strictly private entries with category, tags, gratitude lists, and optional opt-in AI reflections.
8. `conversations` — Companion chat threads with explicit `remember_context` flag.
9. `conversation_messages` — Persistent user/assistant messages with source (`gemini` / `fallback` / `crisis`) and `is_crisis` marker.
10. `personal_goals` — Self-paced goals with target dates, 0–100 progress, and status.
11. `goal_milestones` — Actionable sub-steps linked to `personal_goals`.
12. `achievements` — Personal milestones timeline linked optionally to goals.
13. `jomo_challenges` — Curated catalog of daily and weekly Joy Of Missing Out activities.
14. `jomo_completions` — User starts, completions, skips, and reflections linked to `jomo_challenges`.
15. `intervention_sessions` — Consent-gated 3-minute emergency reset records with before/after intensity.
16. `digital_wellness_logs` — Self-reported social media usage and digital break sessions.
17. `weekly_insights` — Saved weekly snapshots separating `observed_patterns_json` from `ai_interpretation_json`.
18. `notification_preferences` — User-controlled reminder categories, frequency, timing, and full opt-out.
19. `ai_usage_logs` — Per-user daily AI request quota tracking.

## Migrating to Managed PostgreSQL / Supabase

All tables follow standard SQL types (`TEXT`, `INTEGER`, `TIMESTAMP`). When deploying against Supabase PostgreSQL:
- Enable Row Level Security (`ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;`) on every user-owned table.
- Add ownership policies: `CREATE POLICY "user_isolation" ON <table_name> USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);`.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.
