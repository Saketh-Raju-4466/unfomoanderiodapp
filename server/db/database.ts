import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export interface JomoChallengeSeed {
  slug: string;
  title: string;
  description: string;
  category: string;
  cadence: 'daily' | 'weekly';
  durationMinutes: number;
  promptQuestion: string;
}

const JOMO_CATALOG: JomoChallengeSeed[] = [
  {
    slug: 'morning-hour-offline',
    title: 'First 45 Minutes Unplugged',
    description:
      'Keep social feeds closed for the first 45 minutes after waking. Let your own thoughts set the pace of your morning before absorbing anyone else’s highlight reel.',
    category: 'Digital relaxation',
    cadence: 'daily',
    durationMinutes: 45,
    promptQuestion: 'What felt different about starting the day on your own terms?',
  },
  {
    slug: 'solo-coffee-walk',
    title: 'Unscripted 20-Minute Solo Walk',
    description:
      'Take a quiet walk without podcasts, notifications, or taking photos to share. Notice three small details in your immediate surroundings.',
    category: 'Solo activity',
    cadence: 'daily',
    durationMinutes: 20,
    promptQuestion: 'What did you notice when you were not trying to document or optimize the moment?',
  },
  {
    slug: 'three-ordinary-gratitudes',
    title: 'Three Ordinary Wins',
    description:
      'Write down three quiet, unremarkable parts of your life right now that you would miss if they vanished tomorrow.',
    category: 'Gratitude',
    cadence: 'daily',
    durationMinutes: 10,
    promptQuestion: 'Which of these three felt most grounding to name?',
  },
  {
    slug: 'say-no-without-guilt',
    title: 'Decline One Optional Obligation',
    description:
      'Politely turn down one event, group chat spiral, or extra task that drains your energy, and reclaim that hour for rest.',
    category: 'Personal reflection',
    cadence: 'daily',
    durationMinutes: 15,
    promptQuestion: 'What opened up for you once you gave yourself permission to opt out?',
  },
  {
    slug: 'analog-evening-read',
    title: '30 Minutes With Paper & Pen',
    description:
      'Spend half an hour reading a physical book, sketching, or writing by hand with your phone resting in another room.',
    category: 'Offline activity',
    cadence: 'daily',
    durationMinutes: 30,
    promptQuestion: 'How did your attention settle after the first ten minutes?',
  },
  {
    slug: 'mute-comparison-triggers',
    title: 'Curate Your Attention',
    description:
      'Unfollow or mute three accounts that reliably trigger career, financial, or lifestyle comparison without adding genuine learning or connection.',
    category: 'Digital relaxation',
    cadence: 'daily',
    durationMinutes: 10,
    promptQuestion: 'How did it feel to protect your attention intentionally?',
  },
  {
    slug: 'cook-one-slow-meal',
    title: 'Cook One Meal Without Multitasking',
    description:
      'Prepare a simple meal or warm drink from scratch with no second screen playing in the background.',
    category: 'Offline activity',
    cadence: 'daily',
    durationMinutes: 35,
    promptQuestion: 'What made this slower pace enjoyable?',
  },
  {
    slug: 'past-self-letter',
    title: 'Compare Only With Last Year’s You',
    description:
      'List three skills, boundaries, or perspectives you hold today that you did not have twelve months ago.',
    category: 'Personal reflection',
    cadence: 'weekly',
    durationMinutes: 20,
    promptQuestion: 'What progress had you been overlooking because you were measuring against others?',
  },
  {
    slug: 'half-day-social-sabbath',
    title: 'Half-Day Feed Sabbath',
    description:
      'Choose a Saturday or Sunday morning to stay off social platforms for 4 hours and spend time on an offline hobby or unhurried conversation.',
    category: 'Digital relaxation',
    cadence: 'weekly',
    durationMinutes: 240,
    promptQuestion: 'Did you actually miss anything vital during those four hours?',
  },
  {
    slug: 'solo-museum-or-park',
    title: 'Solo Outing of Your Choice',
    description:
      'Visit a library, park, gallery, or café purely for your own curiosity—no posting, no rushing to match anyone else’s schedule.',
    category: 'Solo activity',
    cadence: 'weekly',
    durationMinutes: 90,
    promptQuestion: 'What felt freeing about moving at your own rhythm?',
  },
  {
    slug: 'gratitude-note-real-friend',
    title: 'One Genuine Check-In Message',
    description:
      'Send a thoughtful private message to one person you genuinely care about—replacing passive scrolling with real connection.',
    category: 'Gratitude',
    cadence: 'weekly',
    durationMinutes: 10,
    promptQuestion: 'How did direct connection compare to passively watching updates?',
  },
  {
    slug: 'deep-craft-session',
    title: '60-Minute Deep Focus Block',
    description:
      'Dedicate one uninterrupted hour to a personal skill, side project, or study topic that matters to your own long-term direction.',
    category: 'Offline activity',
    cadence: 'weekly',
    durationMinutes: 60,
    promptQuestion: 'What small step forward did you complete in this hour?',
  },
];

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dbPath = process.env.SQLITE_DB_PATH || path.join(process.cwd(), '.data', 'unfomo.db');
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  initializeSchema(db);
  seedJomoChallenges(db);

  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      bio TEXT DEFAULT '',
      ai_consent INTEGER NOT NULL DEFAULT 1,
      remember_ai_context INTEGER NOT NULL DEFAULT 0,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS onboarding_responses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      primary_concerns TEXT NOT NULL DEFAULT '[]',
      comparison_habits TEXT DEFAULT '',
      career_worries TEXT DEFAULT '',
      lifestyle_comparison TEXT DEFAULT '',
      relationship_fomo TEXT DEFAULT '',
      social_media_habits TEXT DEFAULT '',
      personal_goals TEXT DEFAULT '',
      preferred_intervention_style TEXT DEFAULT 'balanced',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emotional_checkins (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      mood TEXT NOT NULL,
      emotional_intensity INTEGER NOT NULL CHECK (emotional_intensity BETWEEN 1 AND 10),
      comparison_level INTEGER NOT NULL DEFAULT 1 CHECK (comparison_level BETWEEN 1 AND 10),
      positive_experiences TEXT DEFAULT '',
      negative_experiences TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      triggers TEXT NOT NULL DEFAULT '[]',
      checkin_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fomo_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      what_happened TEXT NOT NULL,
      trigger_source TEXT DEFAULT '',
      influenced_by TEXT DEFAULT '',
      thoughts TEXT NOT NULL,
      emotion TEXT NOT NULL,
      intensity INTEGER NOT NULL CHECK (intensity BETWEEN 1 AND 10),
      action_after TEXT DEFAULT '',
      category TEXT NOT NULL,
      categorisation_method TEXT NOT NULL DEFAULT 'manual',
      ai_analysis_json TEXT,
      event_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Reflection',
      tags TEXT NOT NULL DEFAULT '[]',
      gratitude_items TEXT NOT NULL DEFAULT '[]',
      entry_date TEXT NOT NULL,
      ai_reflection_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      remember_context INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversation_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'user',
      is_crisis INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS personal_goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Personal',
      target_date TEXT,
      progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS goal_milestones (
      id TEXT PRIMARY KEY,
      goal_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (goal_id) REFERENCES personal_goals(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      goal_id TEXT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      achieved_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (goal_id) REFERENCES personal_goals(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS jomo_challenges (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      cadence TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly')),
      duration_minutes INTEGER NOT NULL DEFAULT 15,
      prompt_question TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jomo_completions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      challenge_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('started', 'completed', 'skipped')),
      reflection_note TEXT DEFAULT '',
      feeling_after TEXT DEFAULT '',
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_id) REFERENCES jomo_challenges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS intervention_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trigger_situation TEXT NOT NULL,
      initial_intensity INTEGER NOT NULL CHECK (initial_intensity BETWEEN 1 AND 10),
      breathing_completed INTEGER NOT NULL DEFAULT 0,
      facts TEXT DEFAULT '',
      assumptions TEXT DEFAULT '',
      can_control TEXT DEFAULT '',
      cannot_control TEXT DEFAULT '',
      next_action TEXT DEFAULT '',
      final_intensity INTEGER NOT NULL CHECK (final_intensity BETWEEN 1 AND 10),
      duration_seconds INTEGER NOT NULL DEFAULT 180,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS digital_wellness_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      log_type TEXT NOT NULL CHECK (log_type IN ('usage', 'break')),
      platform TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 0,
      comparison_level INTEGER NOT NULL DEFAULT 1 CHECK (comparison_level BETWEEN 1 AND 10),
      break_goal_minutes INTEGER DEFAULT 0,
      break_completed INTEGER NOT NULL DEFAULT 0,
      mood_before TEXT DEFAULT '',
      mood_after TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      log_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weekly_insights (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      observed_patterns_json TEXT NOT NULL,
      ai_interpretation_json TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notification_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      all_disabled INTEGER NOT NULL DEFAULT 0,
      daily_checkin_enabled INTEGER NOT NULL DEFAULT 1,
      weekly_reflection_enabled INTEGER NOT NULL DEFAULT 1,
      goal_reminders_enabled INTEGER NOT NULL DEFAULT 1,
      jomo_challenges_enabled INTEGER NOT NULL DEFAULT 1,
      frequency TEXT NOT NULL DEFAULT 'daily',
      preferred_time TEXT NOT NULL DEFAULT '19:00',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      feature TEXT NOT NULL,
      source TEXT NOT NULL,
      usage_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_checkins_user_date ON emotional_checkins(user_id, checkin_date);
    CREATE INDEX IF NOT EXISTS idx_fomo_user_date ON fomo_events(user_id, event_date);
    CREATE INDEX IF NOT EXISTS idx_journal_user_date ON journal_entries(user_id, entry_date);
    CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON conversation_messages(conversation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_goals_user ON personal_goals(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_milestones_goal ON goal_milestones(goal_id);
    CREATE INDEX IF NOT EXISTS idx_achievements_user ON achievements(user_id, achieved_date);
    CREATE INDEX IF NOT EXISTS idx_jomo_comp_user ON jomo_completions(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_interventions_user ON intervention_sessions(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_wellness_user_date ON digital_wellness_logs(user_id, log_date);
    CREATE INDEX IF NOT EXISTS idx_insights_user ON weekly_insights(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_usage_user_date ON ai_usage_logs(user_id, usage_date);
  `);
}

function seedJomoChallenges(db: Database.Database): void {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO jomo_challenges
      (id, slug, title, description, category, cadence, duration_minutes, prompt_question)
    VALUES
      (@id, @slug, @title, @description, @category, @cadence, @durationMinutes, @promptQuestion)
  `);

  const tx = db.transaction((items: JomoChallengeSeed[]) => {
    for (const item of items) {
      insert.run({
        id: `jomo_${item.slug}`,
        slug: item.slug,
        title: item.title,
        description: item.description,
        category: item.category,
        cadence: item.cadence,
        durationMinutes: item.durationMinutes,
        promptQuestion: item.promptQuestion,
      });
    }
  });
  tx(JOMO_CATALOG);
}
