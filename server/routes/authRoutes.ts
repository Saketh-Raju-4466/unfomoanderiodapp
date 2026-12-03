import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import {
  type AuthRequest,
  clearSessionCookie,
  consumePasswordResetToken,
  createPasswordResetToken,
  createSession,
  generateId,
  hashPassword,
  requireAuth,
  revokeAllUserSessions,
  revokeSession,
  sanitizeText,
  setSessionCookie,
  verifyPassword,
} from '../security/auth.ts';

const router = Router();

const registerSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long.')
    .max(128),
  displayName: z.string().trim().min(1, 'Please enter your name.').max(80),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const resetRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

const resetConfirmSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long.').max(128),
});

router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
      return;
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    const displayName = sanitizeText(parsed.data.displayName, 80);

    const existing = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }

    const userId = generateId('usr');
    const passwordHash = await hashPassword(parsed.data.password);

    db.prepare(
      `INSERT INTO profiles (id, email, password_hash, display_name, bio, ai_consent, remember_ai_context, onboarding_completed)
       VALUES (?, ?, ?, ?, '', 1, 0, 0)`
    ).run(userId, email, passwordHash, displayName);

    db.prepare(
      `INSERT INTO notification_preferences (id, user_id) VALUES (?, ?)`
    ).run(generateId('notif'), userId);

    const session = createSession(userId);
    setSessionCookie(req, res, session.token);

    res.status(201).json({
      token: session.token,
      user: {
        id: userId,
        email,
        displayName,
        bio: '',
        aiConsent: true,
        rememberAiContext: false,
        onboardingCompleted: false,
      },
    });
  } catch (err) {
    console.error('Register error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Unable to complete registration right now.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
      return;
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    const row = db
      .prepare(
        `SELECT id, email, password_hash, display_name, bio, ai_consent, remember_ai_context, onboarding_completed, created_at
         FROM profiles WHERE email = ?`
      )
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          display_name: string;
          bio: string;
          ai_consent: number;
          remember_ai_context: number;
          onboarding_completed: number;
          created_at: string;
        }
      | undefined;

    if (!row || !(await verifyPassword(parsed.data.password, row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const session = createSession(row.id);
    setSessionCookie(req, res, session.token);

    res.json({
      token: session.token,
      user: {
        id: row.id,
        email: row.email,
        displayName: row.display_name,
        bio: row.bio || '',
        aiConsent: row.ai_consent === 1,
        rememberAiContext: row.remember_ai_context === 1,
        onboardingCompleted: row.onboarding_completed === 1,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    console.error('Login error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.sessionToken) {
    revokeSession(req.sessionToken);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({
    user: req.user,
    token: req.sessionToken,
  });
});

router.post('/password-reset/request', (req, res) => {
  const parsed = resetRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid email is required.' });
    return;
  }
  const db = getDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare(`SELECT id FROM profiles WHERE email = ?`).get(email) as
    | { id: string }
    | undefined;

  let resetTokenForLocalDev: string | undefined;
  if (user) {
    const created = createPasswordResetToken(user.id);
    // In local/non-SMTP deployments, return a one-time token for immediate self-service verification.
    // In production with SMTP configured, email the token instead of returning it.
    if (!process.env.SMTP_HOST) {
      resetTokenForLocalDev = created.token;
    }
  }

  res.json({
    message:
      'If an account exists for that email, a one-time password reset token has been generated (valid for 30 minutes).',
    ...(resetTokenForLocalDev ? { localResetToken: resetTokenForLocalDev } : {}),
  });
});

router.post('/password-reset/confirm', async (req, res) => {
  try {
    const parsed = resetConfirmSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
      return;
    }

    const userId = consumePasswordResetToken(parsed.data.token);
    if (!userId) {
      res.status(400).json({ error: 'Reset token is invalid or has expired.' });
      return;
    }

    const db = getDb();
    const newHash = await hashPassword(parsed.data.newPassword);
    db.prepare(`UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      newHash,
      userId
    );
    revokeAllUserSessions(userId);
    res.json({ message: 'Your password has been updated. Please sign in with your new password.' });
  } catch (err) {
    console.error('Reset confirm error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Could not reset password right now.' });
  }
});

// Profile management
const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().max(400).optional(),
  aiConsent: z.boolean().optional(),
  rememberAiContext: z.boolean().optional(),
});

router.patch('/profile', requireAuth, (req: AuthRequest, res) => {
  const parsed = profilePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const current = req.user!;

  const nextName =
    parsed.data.displayName !== undefined
      ? sanitizeText(parsed.data.displayName, 80)
      : current.displayName;
  const nextBio = parsed.data.bio !== undefined ? sanitizeText(parsed.data.bio, 400) : current.bio;
  const nextAiConsent =
    parsed.data.aiConsent !== undefined ? (parsed.data.aiConsent ? 1 : 0) : current.aiConsent ? 1 : 0;
  const nextRemember =
    parsed.data.rememberAiContext !== undefined
      ? parsed.data.rememberAiContext
        ? 1
        : 0
      : current.rememberAiContext
        ? 1
        : 0;

  db.prepare(
    `UPDATE profiles
     SET display_name = ?, bio = ?, ai_consent = ?, remember_ai_context = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextName, nextBio, nextAiConsent, nextRemember, userId);

  res.json({
    user: {
      ...current,
      displayName: nextName,
      bio: nextBio,
      aiConsent: nextAiConsent === 1,
      rememberAiContext: nextRemember === 1,
    },
  });
});

// Onboarding responses
const onboardingSchema = z.object({
  primaryConcerns: z.array(z.string().max(80)).max(15).default([]),
  comparisonHabits: z.string().max(1000).default(''),
  careerWorries: z.string().max(1000).default(''),
  lifestyleComparison: z.string().max(1000).default(''),
  relationshipFomo: z.string().max(1000).default(''),
  socialMediaHabits: z.string().max(1000).default(''),
  personalGoals: z.string().max(1000).default(''),
  preferredInterventionStyle: z.enum(['gentle', 'balanced', 'practical', 'structured']).default('balanced'),
  completed: z.boolean().optional(),
});

router.get('/onboarding', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM onboarding_responses WHERE user_id = ?`)
    .get(req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.json({ onboarding: null });
    return;
  }

  res.json({
    onboarding: {
      primaryConcerns: JSON.parse((row.primary_concerns as string) || '[]'),
      comparisonHabits: row.comparison_habits || '',
      careerWorries: row.career_worries || '',
      lifestyleComparison: row.lifestyle_comparison || '',
      relationshipFomo: row.relationship_fomo || '',
      socialMediaHabits: row.social_media_habits || '',
      personalGoals: row.personal_goals || '',
      preferredInterventionStyle: row.preferred_intervention_style || 'balanced',
      updatedAt: row.updated_at,
    },
  });
});

router.put('/onboarding', requireAuth, (req: AuthRequest, res) => {
  const parsed = onboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid onboarding details.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const d = parsed.data;

  db.prepare(
    `INSERT INTO onboarding_responses
      (id, user_id, primary_concerns, comparison_habits, career_worries, lifestyle_comparison,
       relationship_fomo, social_media_habits, personal_goals, preferred_intervention_style, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       primary_concerns = excluded.primary_concerns,
       comparison_habits = excluded.comparison_habits,
       career_worries = excluded.career_worries,
       lifestyle_comparison = excluded.lifestyle_comparison,
       relationship_fomo = excluded.relationship_fomo,
       social_media_habits = excluded.social_media_habits,
       personal_goals = excluded.personal_goals,
       preferred_intervention_style = excluded.preferred_intervention_style,
       updated_at = datetime('now')`
  ).run(
    generateId('onb'),
    userId,
    JSON.stringify(d.primaryConcerns.map((c) => sanitizeText(c, 80))),
    sanitizeText(d.comparisonHabits, 1000),
    sanitizeText(d.careerWorries, 1000),
    sanitizeText(d.lifestyleComparison, 1000),
    sanitizeText(d.relationshipFomo, 1000),
    sanitizeText(d.socialMediaHabits, 1000),
    sanitizeText(d.personalGoals, 1000),
    d.preferredInterventionStyle
  );

  if (d.completed !== false) {
    db.prepare(`UPDATE profiles SET onboarding_completed = 1, updated_at = datetime('now') WHERE id = ?`).run(
      userId
    );
  }

  res.json({ ok: true, onboardingCompleted: true });
});

// Notification preferences
const notifSchema = z.object({
  allDisabled: z.boolean(),
  dailyCheckinEnabled: z.boolean(),
  weeklyReflectionEnabled: z.boolean(),
  goalRemindersEnabled: z.boolean(),
  jomoChallengesEnabled: z.boolean(),
  frequency: z.enum(['daily', 'weekdays', 'weekly']),
  preferredTime: z.string().regex(/^\d{2}:\d{2}$/, 'Preferred time must be HH:MM'),
});

router.get('/notifications', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  let row = db
    .prepare(`SELECT * FROM notification_preferences WHERE user_id = ?`)
    .get(req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    db.prepare(`INSERT INTO notification_preferences (id, user_id) VALUES (?, ?)`).run(
      generateId('notif'),
      req.user!.id
    );
    row = db
      .prepare(`SELECT * FROM notification_preferences WHERE user_id = ?`)
      .get(req.user!.id) as Record<string, unknown>;
  }

  res.json({
    preferences: {
      allDisabled: row.all_disabled === 1,
      dailyCheckinEnabled: row.daily_checkin_enabled === 1,
      weeklyReflectionEnabled: row.weekly_reflection_enabled === 1,
      goalRemindersEnabled: row.goal_reminders_enabled === 1,
      jomoChallengesEnabled: row.jomo_challenges_enabled === 1,
      frequency: row.frequency,
      preferredTime: row.preferred_time,
    },
  });
});

router.put('/notifications', requireAuth, (req: AuthRequest, res) => {
  const parsed = notifSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid notification settings.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO notification_preferences
      (id, user_id, all_disabled, daily_checkin_enabled, weekly_reflection_enabled,
       goal_reminders_enabled, jomo_challenges_enabled, frequency, preferred_time, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       all_disabled = excluded.all_disabled,
       daily_checkin_enabled = excluded.daily_checkin_enabled,
       weekly_reflection_enabled = excluded.weekly_reflection_enabled,
       goal_reminders_enabled = excluded.goal_reminders_enabled,
       jomo_challenges_enabled = excluded.jomo_challenges_enabled,
       frequency = excluded.frequency,
       preferred_time = excluded.preferred_time,
       updated_at = datetime('now')`
  ).run(
    generateId('notif'),
    req.user!.id,
    d.allDisabled ? 1 : 0,
    d.dailyCheckinEnabled ? 1 : 0,
    d.weeklyReflectionEnabled ? 1 : 0,
    d.goalRemindersEnabled ? 1 : 0,
    d.jomoChallengesEnabled ? 1 : 0,
    d.frequency,
    d.preferredTime
  );

  res.json({ preferences: d });
});

// Privacy: Full personal data export
router.get('/privacy/export', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const exportBundle = {
    exportedAt: new Date().toISOString(),
    product: 'UNFOMO',
    profile: db
      .prepare(
        `SELECT id, email, display_name, bio, ai_consent, remember_ai_context, onboarding_completed, created_at
         FROM profiles WHERE id = ?`
      )
      .get(userId),
    onboardingResponses: db
      .prepare(`SELECT * FROM onboarding_responses WHERE user_id = ?`)
      .get(userId) || null,
    emotionalCheckins: db
      .prepare(`SELECT * FROM emotional_checkins WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    fomoEvents: db
      .prepare(`SELECT * FROM fomo_events WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    journalEntries: db
      .prepare(`SELECT * FROM journal_entries WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    conversations: db
      .prepare(`SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC`)
      .all(userId),
    conversationMessages: db
      .prepare(`SELECT * FROM conversation_messages WHERE user_id = ? ORDER BY created_at ASC`)
      .all(userId),
    personalGoals: db
      .prepare(`SELECT * FROM personal_goals WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    goalMilestones: db
      .prepare(`SELECT * FROM goal_milestones WHERE user_id = ? ORDER BY created_at ASC`)
      .all(userId),
    achievements: db
      .prepare(`SELECT * FROM achievements WHERE user_id = ? ORDER BY achieved_date DESC`)
      .all(userId),
    jomoCompletions: db
      .prepare(`SELECT * FROM jomo_completions WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    interventionSessions: db
      .prepare(`SELECT * FROM intervention_sessions WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    digitalWellnessLogs: db
      .prepare(`SELECT * FROM digital_wellness_logs WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    weeklyInsights: db
      .prepare(`SELECT * FROM weekly_insights WHERE user_id = ? ORDER BY created_at DESC`)
      .all(userId),
    notificationPreferences: db
      .prepare(`SELECT * FROM notification_preferences WHERE user_id = ?`)
      .get(userId) || null,
  };

  res.setHeader('Content-Disposition', 'attachment; filename="unfomo-personal-data-export.json"');
  res.json(exportBundle);
});

// Privacy: Permanent account deletion
router.delete('/privacy/account', requireAuth, async (req: AuthRequest, res) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Please confirm your password to delete your account.' });
      return;
    }

    const db = getDb();
    const userId = req.user!.id;
    const row = db
      .prepare(`SELECT password_hash FROM profiles WHERE id = ?`)
      .get(userId) as { password_hash: string } | undefined;

    if (!row || !(await verifyPassword(password, row.password_hash))) {
      res.status(401).json({ error: 'Incorrect password. Account was not deleted.' });
      return;
    }

    db.prepare(`DELETE FROM profiles WHERE id = ?`).run(userId);
    clearSessionCookie(req, res);
    res.json({ ok: true, message: 'Your account and all associated personal data have been permanently deleted.' });
  } catch (err) {
    console.error('Account deletion error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: 'Unable to delete account right now.' });
  }
});

export default router;
