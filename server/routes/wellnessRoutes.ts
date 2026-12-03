import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.ts';
import {
  FOMO_CATEGORIES,
  categoriseFomoEvent,
  generateCompanionReply,
  generateWeeklyInterpretation,
  getAiUsageStatus,
  reflectOnJournalEntry,
  runRealityCheck,
  type ObservedWeeklyData,
} from '../ai/geminiService.ts';
import { type AuthRequest, generateId, requireAuth, sanitizeText } from '../security/auth.ts';

const router = Router();
router.use(requireAuth);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// ===========================================================================
// 1. DASHBOARD SUMMARY (100% Real User Records)
// ===========================================================================
router.get('/dashboard', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const today = todayIso();
  const sevenDaysAgo = daysAgoIso(6);

  const todayCheckins = db
    .prepare(
      `SELECT id, mood, emotional_intensity, comparison_level, created_at
       FROM emotional_checkins WHERE user_id = ? AND checkin_date = ? ORDER BY created_at DESC`
    )
    .all(userId, today);

  const recentFomo = db
    .prepare(
      `SELECT id, category, intensity, emotion, what_happened, event_date, created_at
       FROM fomo_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`
    )
    .all(userId) as Array<{ intensity: number; category: string; event_date: string }>;

  const weekFomo = db
    .prepare(
      `SELECT AVG(intensity) as avg_intensity, COUNT(*) as count
       FROM fomo_events WHERE user_id = ? AND event_date >= ?`
    )
    .get(userId, sevenDaysAgo) as { avg_intensity: number | null; count: number };

  const topTrigger = db
    .prepare(
      `SELECT category, COUNT(*) as count
       FROM fomo_events WHERE user_id = ?
       GROUP BY category ORDER BY count DESC LIMIT 1`
    )
    .get(userId) as { category: string; count: number } | undefined;

  const weeklyTrend = db
    .prepare(
      `SELECT checkin_date as date,
              ROUND(AVG(emotional_intensity), 1) as avgIntensity,
              ROUND(AVG(comparison_level), 1) as avgComparison,
              COUNT(*) as checkins
       FROM emotional_checkins
       WHERE user_id = ? AND checkin_date >= ?
       GROUP BY checkin_date
       ORDER BY checkin_date ASC`
    )
    .all(userId, sevenDaysAgo);

  const activeGoals = db
    .prepare(
      `SELECT id, title, category, target_date, progress, status
       FROM personal_goals WHERE user_id = ? AND status = 'active' ORDER BY updated_at DESC LIMIT 4`
    )
    .all(userId);

  const recentAchievements = db
    .prepare(
      `SELECT id, title, description, achieved_date
       FROM achievements WHERE user_id = ? ORDER BY achieved_date DESC, created_at DESC LIMIT 4`
    )
    .all(userId);

  const dailyChallenges = db
    .prepare(`SELECT * FROM jomo_challenges WHERE cadence = 'daily' ORDER BY id ASC`)
    .all() as Array<Record<string, unknown>>;

  const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % Math.max(1, dailyChallenges.length);
  const dailyJomo = dailyChallenges[dayIndex] || null;

  let dailyJomoStatus: string | null = null;
  if (dailyJomo) {
    const completion = db
      .prepare(
        `SELECT status FROM jomo_completions
         WHERE user_id = ? AND challenge_id = ? AND date(created_at) = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(userId, dailyJomo.id, today) as { status: string } | undefined;
    dailyJomoStatus = completion?.status || null;
  }

  const aiUsage = getAiUsageStatus(userId);

  res.json({
    todayCheckins,
    currentFomoIntensity:
      recentFomo.length > 0 ? recentFomo[0].intensity : null,
    weeklyAvgFomoIntensity:
      weekFomo.avg_intensity !== null ? Number(weekFomo.avg_intensity.toFixed(1)) : null,
    weeklyFomoCount: weekFomo.count,
    mostFrequentTrigger: topTrigger || null,
    weeklyTrend,
    activeGoals,
    recentAchievements,
    dailyJomo: dailyJomo ? { ...dailyJomo, todayStatus: dailyJomoStatus } : null,
    aiUsage,
  });
});

// ===========================================================================
// 2. FOMO DETECTOR & INTERACTIVE AI REALITY CHECK
// ===========================================================================
const fomoCreateSchema = z.object({
  whatHappened: z.string().trim().min(3, 'Please describe what happened.').max(1500),
  triggerSource: z.string().max(400).default(''),
  influencedBy: z.string().max(300).default(''),
  thoughts: z.string().trim().min(2, 'Please capture what you were thinking.').max(1500),
  emotion: z.string().trim().min(1, 'Please select or enter the emotion.').max(80),
  intensity: z.number().int().min(1).max(10),
  actionAfter: z.string().max(1000).default(''),
  category: z.enum(FOMO_CATEGORIES),
  categorisationMethod: z.enum(['manual', 'ai', 'fallback']).default('manual'),
  aiAnalysis: z.any().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.get('/fomo', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const categoryFilter = typeof req.query.category === 'string' ? req.query.category : '';

  const rows = categoryFilter
    ? db
        .prepare(
          `SELECT * FROM fomo_events WHERE user_id = ? AND category = ? ORDER BY event_date DESC, created_at DESC`
        )
        .all(userId, categoryFilter)
    : db
        .prepare(
          `SELECT * FROM fomo_events WHERE user_id = ? ORDER BY event_date DESC, created_at DESC`
        )
        .all(userId);

  const frequency = db
    .prepare(
      `SELECT category, COUNT(*) as count, ROUND(AVG(intensity), 1) as avgIntensity
       FROM fomo_events WHERE user_id = ? GROUP BY category ORDER BY count DESC`
    )
    .all(userId);

  const events = (rows as Array<Record<string, unknown>>).map((r) => ({
    ...r,
    ai_analysis: r.ai_analysis_json ? JSON.parse(r.ai_analysis_json as string) : null,
  }));

  res.json({ events, frequency });
});

router.post('/fomo', (req: AuthRequest, res) => {
  const parsed = fomoCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid FOMO event data.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('fomo');
  const eventDate = d.eventDate || todayIso();

  db.prepare(
    `INSERT INTO fomo_events
      (id, user_id, what_happened, trigger_source, influenced_by, thoughts, emotion, intensity,
       action_after, category, categorisation_method, ai_analysis_json, event_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    sanitizeText(d.whatHappened, 1500),
    sanitizeText(d.triggerSource, 400),
    sanitizeText(d.influencedBy, 300),
    sanitizeText(d.thoughts, 1500),
    sanitizeText(d.emotion, 80),
    d.intensity,
    sanitizeText(d.actionAfter, 1000),
    d.category,
    d.categorisationMethod,
    d.aiAnalysis ? JSON.stringify(d.aiAnalysis) : null,
    eventDate
  );

  const created = db.prepare(`SELECT * FROM fomo_events WHERE id = ?`).get(id) as Record<string, unknown>;
  res.status(201).json({
    event: {
      ...created,
      ai_analysis: created.ai_analysis_json ? JSON.parse(created.ai_analysis_json as string) : null,
    },
  });
});

router.delete('/fomo/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM fomo_events WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'FOMO reflection not found.' });
    return;
  }
  res.json({ ok: true });
});

router.post('/fomo/categorise', async (req: AuthRequest, res) => {
  const schema = z.object({
    whatHappened: z.string().trim().min(2).max(1500),
    thoughts: z.string().max(1500).default(''),
    triggerSource: z.string().max(400).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please describe what happened before categorising.' });
    return;
  }

  const result = await categoriseFomoEvent(req.user!.id, {
    whatHappened: sanitizeText(parsed.data.whatHappened, 1500),
    thoughts: sanitizeText(parsed.data.thoughts, 1500),
    triggerSource: parsed.data.triggerSource ? sanitizeText(parsed.data.triggerSource, 400) : '',
    allowAi: req.user!.aiConsent,
  });

  res.json(result);
});

router.post('/fomo/reality-check', async (req: AuthRequest, res) => {
  const schema = z.object({
    thought: z.string().trim().min(5, 'Please share a thought or situation (at least 5 characters).').max(2000),
    context: z.string().max(1500).optional(),
    intensity: z.number().int().min(1).max(10).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a thought to examine.' });
    return;
  }

  const result = await runRealityCheck(req.user!.id, {
    thought: sanitizeText(parsed.data.thought, 2000),
    context: parsed.data.context ? sanitizeText(parsed.data.context, 1500) : '',
    intensity: parsed.data.intensity,
    allowAi: req.user!.aiConsent,
  });

  res.json(result);
});

// ===========================================================================
// 3. EMOTIONAL CHECK-INS (Multiple Per Day Supported)
// ===========================================================================
const checkinSchema = z.object({
  mood: z.string().trim().min(1, 'Mood is required.').max(60),
  emotionalIntensity: z.number().int().min(1).max(10),
  comparisonLevel: z.number().int().min(1).max(10).default(1),
  positiveExperiences: z.string().max(1000).default(''),
  negativeExperiences: z.string().max(1000).default(''),
  notes: z.string().max(1500).default(''),
  triggers: z.array(z.string().max(60)).max(10).default([]),
  checkinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.get('/checkins', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const rows = db
    .prepare(
      `SELECT * FROM emotional_checkins WHERE user_id = ? ORDER BY checkin_date DESC, created_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const checkins = rows.map((r) => ({
    ...r,
    triggers: JSON.parse((r.triggers as string) || '[]'),
  }));

  const sevenDaysAgo = daysAgoIso(6);
  const weeklySummary = db
    .prepare(
      `SELECT COUNT(*) as totalCheckins,
              ROUND(AVG(emotional_intensity), 1) as avgIntensity,
              ROUND(AVG(comparison_level), 1) as avgComparison
       FROM emotional_checkins WHERE user_id = ? AND checkin_date >= ?`
    )
    .get(userId, sevenDaysAgo);

  res.json({ checkins, weeklySummary });
});

router.post('/checkins', (req: AuthRequest, res) => {
  const parsed = checkinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid check-in.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('chk');
  const checkinDate = d.checkinDate || todayIso();

  db.prepare(
    `INSERT INTO emotional_checkins
      (id, user_id, mood, emotional_intensity, comparison_level, positive_experiences,
       negative_experiences, notes, triggers, checkin_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    sanitizeText(d.mood, 60),
    d.emotionalIntensity,
    d.comparisonLevel,
    sanitizeText(d.positiveExperiences, 1000),
    sanitizeText(d.negativeExperiences, 1000),
    sanitizeText(d.notes, 1500),
    JSON.stringify(d.triggers.map((t) => sanitizeText(t, 60))),
    checkinDate
  );

  const created = db.prepare(`SELECT * FROM emotional_checkins WHERE id = ?`).get(id) as Record<string, unknown>;
  res.status(201).json({
    checkin: { ...created, triggers: JSON.parse((created.triggers as string) || '[]') },
  });
});

router.patch('/checkins/:id', (req: AuthRequest, res) => {
  const parsed = checkinSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid check-in update.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM emotional_checkins WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Check-in not found.' });
    return;
  }

  const d = parsed.data;
  db.prepare(
    `UPDATE emotional_checkins
     SET mood = ?, emotional_intensity = ?, comparison_level = ?,
         positive_experiences = ?, negative_experiences = ?, notes = ?,
         triggers = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    d.mood !== undefined ? sanitizeText(d.mood, 60) : existing.mood,
    d.emotionalIntensity !== undefined ? d.emotionalIntensity : existing.emotional_intensity,
    d.comparisonLevel !== undefined ? d.comparisonLevel : existing.comparison_level,
    d.positiveExperiences !== undefined
      ? sanitizeText(d.positiveExperiences, 1000)
      : existing.positive_experiences,
    d.negativeExperiences !== undefined
      ? sanitizeText(d.negativeExperiences, 1000)
      : existing.negative_experiences,
    d.notes !== undefined ? sanitizeText(d.notes, 1500) : existing.notes,
    d.triggers !== undefined ? JSON.stringify(d.triggers) : existing.triggers,
    req.params.id,
    req.user!.id
  );

  const updated = db.prepare(`SELECT * FROM emotional_checkins WHERE id = ?`).get(req.params.id) as Record<
    string,
    unknown
  >;
  res.json({
    checkin: { ...updated, triggers: JSON.parse((updated.triggers as string) || '[]') },
  });
});

router.delete('/checkins/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM emotional_checkins WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Check-in not found.' });
    return;
  }
  res.json({ ok: true });
});

// ===========================================================================
// 4. PRIVATE JOURNAL (Strictly Private; Explicit Opt-In AI Only)
// ===========================================================================
const journalSchema = z.object({
  title: z.string().trim().min(1, 'Please add a title.').max(160),
  content: z.string().trim().min(1, 'Please write your reflection.').max(10000),
  category: z.string().trim().min(1).max(60).default('Reflection'),
  tags: z.array(z.string().max(40)).max(12).default([]),
  gratitudeItems: z.array(z.string().max(240)).max(10).default([]),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.get('/journal', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const dateFrom = typeof req.query.from === 'string' ? req.query.from.trim() : '';
  const dateTo = typeof req.query.to === 'string' ? req.query.to.trim() : '';

  let sql = `SELECT * FROM journal_entries WHERE user_id = ?`;
  const params: unknown[] = [userId];

  if (category) {
    sql += ` AND category = ?`;
    params.push(category);
  }
  if (dateFrom) {
    sql += ` AND entry_date >= ?`;
    params.push(dateFrom);
  }
  if (dateTo) {
    sql += ` AND entry_date <= ?`;
    params.push(dateTo);
  }
  if (search) {
    sql += ` AND (lower(title) LIKE ? OR lower(content) LIKE ? OR lower(tags) LIKE ?)`;
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  sql += ` ORDER BY entry_date DESC, created_at DESC`;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const entries = rows.map((r) => ({
    ...r,
    tags: JSON.parse((r.tags as string) || '[]'),
    gratitudeItems: JSON.parse((r.gratitude_items as string) || '[]'),
    aiReflection: r.ai_reflection_json ? JSON.parse(r.ai_reflection_json as string) : null,
  }));

  res.json({ entries });
});

router.post('/journal', (req: AuthRequest, res) => {
  const parsed = journalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid journal entry.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('jrn');
  const entryDate = d.entryDate || todayIso();

  db.prepare(
    `INSERT INTO journal_entries
      (id, user_id, title, content, category, tags, gratitude_items, entry_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    sanitizeText(d.title, 160),
    sanitizeText(d.content, 10000),
    sanitizeText(d.category, 60),
    JSON.stringify(d.tags.map((t) => sanitizeText(t, 40)).filter(Boolean)),
    JSON.stringify(d.gratitudeItems.map((g) => sanitizeText(g, 240)).filter(Boolean)),
    entryDate
  );

  const created = db.prepare(`SELECT * FROM journal_entries WHERE id = ?`).get(id) as Record<string, unknown>;
  res.status(201).json({
    entry: {
      ...created,
      tags: JSON.parse((created.tags as string) || '[]'),
      gratitudeItems: JSON.parse((created.gratitude_items as string) || '[]'),
      aiReflection: null,
    },
  });
});

router.patch('/journal/:id', (req: AuthRequest, res) => {
  const parsed = journalSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid journal update.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM journal_entries WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Journal entry not found.' });
    return;
  }

  const d = parsed.data;
  db.prepare(
    `UPDATE journal_entries
     SET title = ?, content = ?, category = ?, tags = ?, gratitude_items = ?, entry_date = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    d.title !== undefined ? sanitizeText(d.title, 160) : existing.title,
    d.content !== undefined ? sanitizeText(d.content, 10000) : existing.content,
    d.category !== undefined ? sanitizeText(d.category, 60) : existing.category,
    d.tags !== undefined ? JSON.stringify(d.tags) : existing.tags,
    d.gratitudeItems !== undefined ? JSON.stringify(d.gratitudeItems) : existing.gratitude_items,
    d.entryDate !== undefined ? d.entryDate : existing.entry_date,
    req.params.id,
    req.user!.id
  );

  const updated = db.prepare(`SELECT * FROM journal_entries WHERE id = ?`).get(req.params.id) as Record<
    string,
    unknown
  >;
  res.json({
    entry: {
      ...updated,
      tags: JSON.parse((updated.tags as string) || '[]'),
      gratitudeItems: JSON.parse((updated.gratitude_items as string) || '[]'),
      aiReflection: updated.ai_reflection_json ? JSON.parse(updated.ai_reflection_json as string) : null,
    },
  });
});

router.delete('/journal/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM journal_entries WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);

  if (info.changes === 0) {
    res.status(404).json({ error: 'Journal entry not found.' });
    return;
  }
  res.json({ ok: true });
});

router.post('/journal/:id/reflect', async (req: AuthRequest, res) => {
  if (req.body?.explicitConsent !== true) {
    res.status(400).json({ error: 'Explicit opt-in consent is required before sharing a journal entry with AI.' });
    return;
  }
  const db = getDb();
  const entry = db
    .prepare(`SELECT id, title, content, category FROM journal_entries WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as
    | { id: string; title: string; content: string; category: string }
    | undefined;

  if (!entry) {
    res.status(404).json({ error: 'Journal entry not found.' });
    return;
  }

  const reflection = await reflectOnJournalEntry(req.user!.id, entry, req.user!.aiConsent);
  db.prepare(`UPDATE journal_entries SET ai_reflection_json = ?, updated_at = datetime('now') WHERE id = ?`).run(
    JSON.stringify(reflection),
    entry.id
  );
  res.json({ reflection });
});

// ===========================================================================
// 5. PERSONAL GROWTH: GOALS, MILESTONES & ACHIEVEMENTS
// ===========================================================================
const goalSchema = z.object({
  title: z.string().trim().min(2, 'Goal title is required.').max(140),
  description: z.string().max(1000).default(''),
  category: z.string().trim().max(60).default('Personal'),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  progress: z.number().int().min(0).max(100).default(0),
  status: z.enum(['active', 'completed', 'paused']).default('active'),
});

router.get('/journey', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const goals = db
    .prepare(`SELECT * FROM personal_goals WHERE user_id = ? ORDER BY status ASC, updated_at DESC`)
    .all(userId) as Array<Record<string, unknown>>;

  const milestones = db
    .prepare(`SELECT * FROM goal_milestones WHERE user_id = ? ORDER BY created_at ASC`)
    .all(userId) as Array<Record<string, unknown>>;

  const achievements = db
    .prepare(`SELECT * FROM achievements WHERE user_id = ? ORDER BY achieved_date DESC, created_at DESC`)
    .all(userId);

  const milestonesByGoal = new Map<string, Array<Record<string, unknown>>>();
  for (const m of milestones) {
    const gid = m.goal_id as string;
    const list = milestonesByGoal.get(gid) || [];
    list.push({ ...m, is_completed: m.is_completed === 1 });
    milestonesByGoal.set(gid, list);
  }

  res.json({
    goals: goals.map((g) => ({
      ...g,
      milestones: milestonesByGoal.get(g.id as string) || [],
    })),
    achievements,
  });
});

router.post('/journey/goals', (req: AuthRequest, res) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('goal');
  db.prepare(
    `INSERT INTO personal_goals (id, user_id, title, description, category, target_date, progress, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    sanitizeText(d.title, 140),
    sanitizeText(d.description, 1000),
    sanitizeText(d.category, 60),
    d.targetDate ?? null,
    d.progress,
    d.status
  );

  const created = db.prepare(`SELECT * FROM personal_goals WHERE id = ?`).get(id);
  res.status(201).json({ goal: { ...(created as Record<string, unknown>), milestones: [] } });
});

router.patch('/journey/goals/:id', (req: AuthRequest, res) => {
  const parsed = goalSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid goal update.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM personal_goals WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Goal not found.' });
    return;
  }

  const d = parsed.data;
  const nextStatus = d.status !== undefined ? d.status : (existing.status as string);
  const nextProgress =
    nextStatus === 'completed'
      ? 100
      : d.progress !== undefined
        ? d.progress
        : (existing.progress as number);

  db.prepare(
    `UPDATE personal_goals
     SET title = ?, description = ?, category = ?, target_date = ?, progress = ?, status = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    d.title !== undefined ? sanitizeText(d.title, 140) : existing.title,
    d.description !== undefined ? sanitizeText(d.description, 1000) : existing.description,
    d.category !== undefined ? sanitizeText(d.category, 60) : existing.category,
    d.targetDate !== undefined ? d.targetDate : existing.target_date,
    nextProgress,
    nextStatus,
    req.params.id,
    req.user!.id
  );

  const updated = db.prepare(`SELECT * FROM personal_goals WHERE id = ?`).get(req.params.id);
  res.json({ goal: updated });
});

router.delete('/journey/goals/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM personal_goals WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Goal not found.' });
    return;
  }
  res.json({ ok: true });
});

router.post('/journey/goals/:id/milestones', (req: AuthRequest, res) => {
  const title = typeof req.body?.title === 'string' ? sanitizeText(req.body.title, 140) : '';
  if (title.length < 2) {
    res.status(400).json({ error: 'Milestone title must be at least 2 characters.' });
    return;
  }

  const db = getDb();
  const goal = db
    .prepare(`SELECT id FROM personal_goals WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id);
  if (!goal) {
    res.status(404).json({ error: 'Goal not found.' });
    return;
  }

  const id = generateId('mls');
  db.prepare(`INSERT INTO goal_milestones (id, goal_id, user_id, title) VALUES (?, ?, ?, ?)`).run(
    id,
    req.params.id,
    req.user!.id,
    title
  );

  const created = db.prepare(`SELECT * FROM goal_milestones WHERE id = ?`).get(id) as Record<string, unknown>;
  res.status(201).json({ milestone: { ...created, is_completed: false } });
});

router.patch('/journey/milestones/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM goal_milestones WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Milestone not found.' });
    return;
  }

  const nextCompleted = req.body?.isCompleted === true ? 1 : 0;
  db.prepare(
    `UPDATE goal_milestones
     SET is_completed = ?, completed_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextCompleted, nextCompleted ? new Date().toISOString() : null, req.params.id, req.user!.id);

  // Recalculate parent goal progress automatically from milestones
  const stats = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(is_completed) as done
       FROM goal_milestones WHERE goal_id = ? AND user_id = ?`
    )
    .get(existing.goal_id, req.user!.id) as { total: number; done: number | null };

  if (stats.total > 0) {
    const pct = Math.round(((stats.done || 0) / stats.total) * 100);
    db.prepare(
      `UPDATE personal_goals
       SET progress = ?, status = CASE WHEN ? = 100 THEN 'completed' ELSE status END, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(pct, pct, existing.goal_id, req.user!.id);
  }

  res.json({ ok: true, isCompleted: nextCompleted === 1 });
});

router.post('/journey/achievements', (req: AuthRequest, res) => {
  const schema = z.object({
    title: z.string().trim().min(2, 'Achievement title is required.').max(140),
    description: z.string().max(800).default(''),
    goalId: z.string().nullable().optional(),
    achievedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('ach');
  db.prepare(
    `INSERT INTO achievements (id, user_id, goal_id, title, description, achieved_date)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    d.goalId || null,
    sanitizeText(d.title, 140),
    sanitizeText(d.description, 800),
    d.achievedDate || todayIso()
  );

  const created = db.prepare(`SELECT * FROM achievements WHERE id = ?`).get(id);
  res.status(201).json({ achievement: created });
});

router.delete('/journey/achievements/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM achievements WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Achievement not found.' });
    return;
  }
  res.json({ ok: true });
});

// ===========================================================================
// 6. JOMO MODE (Joy Of Missing Out)
// ===========================================================================
router.get('/jomo', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const challenges = db.prepare(`SELECT * FROM jomo_challenges ORDER BY cadence ASC, title ASC`).all();
  const completions = db
    .prepare(
      `SELECT jc.*, c.title as challenge_title, c.category as challenge_category, c.cadence
       FROM jomo_completions jc
       JOIN jomo_challenges c ON c.id = jc.challenge_id
       WHERE jc.user_id = ?
       ORDER BY jc.created_at DESC`
    )
    .all(userId);

  res.json({ challenges, completions });
});

router.post('/jomo/action', (req: AuthRequest, res) => {
  const schema = z.object({
    challengeId: z.string().min(1),
    status: z.enum(['started', 'completed', 'skipped']),
    reflectionNote: z.string().max(1000).default(''),
    feelingAfter: z.string().max(120).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid JOMO challenge action.' });
    return;
  }

  const db = getDb();
  const challenge = db
    .prepare(`SELECT id FROM jomo_challenges WHERE id = ?`)
    .get(parsed.data.challengeId);
  if (!challenge) {
    res.status(404).json({ error: 'Challenge not found.' });
    return;
  }

  const id = generateId('jcmp');
  const completedAt = parsed.data.status === 'completed' ? new Date().toISOString() : null;
  db.prepare(
    `INSERT INTO jomo_completions (id, user_id, challenge_id, status, reflection_note, feeling_after, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    parsed.data.challengeId,
    parsed.data.status,
    sanitizeText(parsed.data.reflectionNote, 1000),
    sanitizeText(parsed.data.feelingAfter, 120),
    completedAt
  );

  const created = db.prepare(`SELECT * FROM jomo_completions WHERE id = ?`).get(id);
  res.status(201).json({ completion: created });
});

// ===========================================================================
// 7. EMERGENCY INTERVENTION (100% Offline-Capable, Consent-Gated Storage)
// ===========================================================================
const interventionSchema = z.object({
  triggerSituation: z.string().trim().min(2, 'Please name what triggered this moment.').max(1200),
  initialIntensity: z.number().int().min(1).max(10),
  breathingCompleted: z.boolean().default(false),
  facts: z.string().max(1200).default(''),
  assumptions: z.string().max(1200).default(''),
  canControl: z.string().max(1000).default(''),
  cannotControl: z.string().max(1000).default(''),
  nextAction: z.string().max(800).default(''),
  finalIntensity: z.number().int().min(1).max(10),
  durationSeconds: z.number().int().min(1).max(3600).default(180),
  consentToStore: z.boolean(),
});

router.get('/interventions', (req: AuthRequest, res) => {
  const db = getDb();
  const sessions = db
    .prepare(`SELECT * FROM intervention_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
    .all(req.user!.id);
  res.json({ sessions });
});

router.post('/interventions', (req: AuthRequest, res) => {
  const parsed = interventionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid session data.' });
    return;
  }

  const d = parsed.data;
  if (!d.consentToStore) {
    res.json({
      stored: false,
      intensityDelta: d.initialIntensity - d.finalIntensity,
      message: 'Session completed privately without saving to your database.',
    });
    return;
  }

  const db = getDb();
  const id = generateId('intv');
  db.prepare(
    `INSERT INTO intervention_sessions
      (id, user_id, trigger_situation, initial_intensity, breathing_completed, facts, assumptions,
       can_control, cannot_control, next_action, final_intensity, duration_seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    sanitizeText(d.triggerSituation, 1200),
    d.initialIntensity,
    d.breathingCompleted ? 1 : 0,
    sanitizeText(d.facts, 1200),
    sanitizeText(d.assumptions, 1200),
    sanitizeText(d.canControl, 1000),
    sanitizeText(d.cannotControl, 1000),
    sanitizeText(d.nextAction, 800),
    d.finalIntensity,
    d.durationSeconds
  );

  const created = db.prepare(`SELECT * FROM intervention_sessions WHERE id = ?`).get(id);
  res.status(201).json({
    stored: true,
    intensityDelta: d.initialIntensity - d.finalIntensity,
    session: created,
  });
});

// ===========================================================================
// 8. DIGITAL WELLNESS MODULE (Self-Reported, Zero Spying)
// ===========================================================================
const wellnessSchema = z.object({
  logType: z.enum(['usage', 'break']),
  platform: z.string().trim().min(1, 'Platform or activity is required.').max(80),
  durationMinutes: z.number().int().min(0).max(1440),
  comparisonLevel: z.number().int().min(1).max(10).default(1),
  breakGoalMinutes: z.number().int().min(0).max(1440).default(0),
  breakCompleted: z.boolean().default(false),
  moodBefore: z.string().max(80).default(''),
  moodAfter: z.string().max(80).default(''),
  notes: z.string().max(1000).default(''),
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.get('/digital-wellness', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const sevenDaysAgo = daysAgoIso(6);

  const logs = db
    .prepare(
      `SELECT * FROM digital_wellness_logs WHERE user_id = ? ORDER BY log_date DESC, created_at DESC LIMIT 60`
    )
    .all(userId);

  const weeklySummary = db
    .prepare(
      `SELECT
         SUM(CASE WHEN log_type = 'usage' THEN duration_minutes ELSE 0 END) as totalUsageMinutes,
         SUM(CASE WHEN log_type = 'break' AND break_completed = 1 THEN 1 ELSE 0 END) as completedBreaks,
         ROUND(AVG(CASE WHEN log_type = 'usage' THEN comparison_level END), 1) as avgComparison
       FROM digital_wellness_logs
       WHERE user_id = ? AND log_date >= ?`
    )
    .get(userId, sevenDaysAgo);

  const platformBreakdown = db
    .prepare(
      `SELECT platform, SUM(duration_minutes) as totalMinutes, ROUND(AVG(comparison_level), 1) as avgComparison
       FROM digital_wellness_logs
       WHERE user_id = ? AND log_type = 'usage' AND log_date >= ?
       GROUP BY platform ORDER BY totalMinutes DESC`
    )
    .all(userId, sevenDaysAgo);

  res.json({ logs, weeklySummary, platformBreakdown });
});

router.post('/digital-wellness', (req: AuthRequest, res) => {
  const parsed = wellnessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid wellness log.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const id = generateId('dwl');
  db.prepare(
    `INSERT INTO digital_wellness_logs
      (id, user_id, log_type, platform, duration_minutes, comparison_level, break_goal_minutes,
       break_completed, mood_before, mood_after, notes, log_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    d.logType,
    sanitizeText(d.platform, 80),
    d.durationMinutes,
    d.comparisonLevel,
    d.breakGoalMinutes,
    d.breakCompleted ? 1 : 0,
    sanitizeText(d.moodBefore, 80),
    sanitizeText(d.moodAfter, 80),
    sanitizeText(d.notes, 1000),
    d.logDate || todayIso()
  );

  const created = db.prepare(`SELECT * FROM digital_wellness_logs WHERE id = ?`).get(id);
  res.status(201).json({ log: created });
});

router.delete('/digital-wellness/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM digital_wellness_logs WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Log not found.' });
    return;
  }
  res.json({ ok: true });
});

// ===========================================================================
// 9. AI COMPANION (Persistent Conversations + Context Consent)
// ===========================================================================
router.get('/companion/conversations', (req: AuthRequest, res) => {
  const db = getDb();
  const conversations = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM conversation_messages m WHERE m.conversation_id = c.id) as message_count
       FROM conversations c
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    conversations: conversations.map((c) => ({
      ...c,
      remember_context: c.remember_context === 1,
    })),
    aiUsage: getAiUsageStatus(req.user!.id),
  });
});

router.post('/companion/conversations', (req: AuthRequest, res) => {
  const title =
    typeof req.body?.title === 'string' && req.body.title.trim()
      ? sanitizeText(req.body.title, 120)
      : 'New Reflection';
  const rememberContext = req.body?.rememberContext === true ? 1 : req.user!.rememberAiContext ? 1 : 0;

  const db = getDb();
  const id = generateId('conv');
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, remember_context) VALUES (?, ?, ?, ?)`
  ).run(id, req.user!.id, title, rememberContext);

  const created = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id) as Record<string, unknown>;
  res.status(201).json({
    conversation: { ...created, remember_context: created.remember_context === 1, message_count: 0 },
  });
});

router.patch('/companion/conversations/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM conversations WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const nextTitle =
    typeof req.body?.title === 'string' && req.body.title.trim()
      ? sanitizeText(req.body.title, 120)
      : existing.title;
  const nextRemember =
    typeof req.body?.rememberContext === 'boolean'
      ? req.body.rememberContext
        ? 1
        : 0
      : existing.remember_context;

  db.prepare(
    `UPDATE conversations SET title = ?, remember_context = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(nextTitle, nextRemember, req.params.id, req.user!.id);

  res.json({ ok: true, title: nextTitle, rememberContext: nextRemember === 1 });
});

router.delete('/companion/conversations/:id', (req: AuthRequest, res) => {
  const db = getDb();
  const info = db
    .prepare(`DELETE FROM conversations WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ ok: true });
});

router.get('/companion/conversations/:id/messages', (req: AuthRequest, res) => {
  const db = getDb();
  const conv = db
    .prepare(`SELECT * FROM conversations WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const messages = db
    .prepare(
      `SELECT * FROM conversation_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC`
    )
    .all(req.params.id, req.user!.id);

  res.json({
    conversation: { ...conv, remember_context: conv.remember_context === 1 },
    messages,
    aiUsage: getAiUsageStatus(req.user!.id),
  });
});

router.post('/companion/conversations/:id/messages', async (req: AuthRequest, res) => {
  const content = typeof req.body?.content === 'string' ? sanitizeText(req.body.content, 2500) : '';
  if (!content) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const db = getDb();
  const conv = db
    .prepare(`SELECT * FROM conversations WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const priorMessages = db
    .prepare(
      `SELECT role, content FROM conversation_messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC`
    )
    .all(req.params.id, req.user!.id) as Array<{ role: 'user' | 'assistant'; content: string }>;

  const userMsgId = generateId('msg');
  db.prepare(
    `INSERT INTO conversation_messages (id, conversation_id, user_id, role, content, source, is_crisis)
     VALUES (?, ?, ?, 'user', ?, 'user', 0)`
  ).run(userMsgId, req.params.id, req.user!.id, content);

  // Auto-title conversation on first message if still default
  if (priorMessages.length === 0 && conv.title === 'New Reflection') {
    const autoTitle = content.length > 52 ? `${content.slice(0, 52)}…` : content;
    db.prepare(`UPDATE conversations SET title = ? WHERE id = ?`).run(autoTitle, req.params.id);
  }

  const aiResult = await generateCompanionReply(req.user!.id, {
    message: content,
    history: priorMessages,
    rememberContext: conv.remember_context === 1,
    allowAi: req.user!.aiConsent,
  });

  const assistantMsgId = generateId('msg');
  db.prepare(
    `INSERT INTO conversation_messages (id, conversation_id, user_id, role, content, source, is_crisis)
     VALUES (?, ?, ?, 'assistant', ?, ?, ?)`
  ).run(
    assistantMsgId,
    req.params.id,
    req.user!.id,
    aiResult.reply,
    aiResult.source,
    aiResult.isCrisis ? 1 : 0
  );

  db.prepare(`UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`).run(req.params.id);

  const userMessage = db.prepare(`SELECT * FROM conversation_messages WHERE id = ?`).get(userMsgId);
  const assistantMessage = db.prepare(`SELECT * FROM conversation_messages WHERE id = ?`).get(assistantMsgId);

  res.status(201).json({
    userMessage,
    assistantMessage,
    aiUnavailable: aiResult.aiUnavailable,
    notice: aiResult.notice,
    aiUsage: getAiUsageStatus(req.user!.id),
  });
});

// ===========================================================================
// 10. ANALYTICS (7 Charts, Real DB Aggregations, Date Filters)
// ===========================================================================
router.get('/analytics', (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const range = typeof req.query.range === 'string' ? req.query.range : '30d';

  let from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)
    ? req.query.from
    : range === '7d'
      ? daysAgoIso(6)
      : daysAgoIso(29);
  let to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)
    ? req.query.to
    : todayIso();

  if (from > to) {
    const tmp = from;
    from = to;
    to = tmp;
  }

  const moodTrends = db
    .prepare(
      `SELECT checkin_date as date,
              ROUND(AVG(emotional_intensity), 1) as emotionalIntensity,
              ROUND(AVG(comparison_level), 1) as comparisonLevel,
              COUNT(*) as count
       FROM emotional_checkins
       WHERE user_id = ? AND checkin_date BETWEEN ? AND ?
       GROUP BY checkin_date ORDER BY checkin_date ASC`
    )
    .all(userId, from, to);

  const fomoIntensityTrends = db
    .prepare(
      `SELECT event_date as date,
              ROUND(AVG(intensity), 1) as avgIntensity,
              COUNT(*) as events
       FROM fomo_events
       WHERE user_id = ? AND event_date BETWEEN ? AND ?
       GROUP BY event_date ORDER BY event_date ASC`
    )
    .all(userId, from, to);

  const triggerDistribution = db
    .prepare(
      `SELECT category, COUNT(*) as count, ROUND(AVG(intensity), 1) as avgIntensity
       FROM fomo_events
       WHERE user_id = ? AND event_date BETWEEN ? AND ?
       GROUP BY category ORDER BY count DESC`
    )
    .all(userId, from, to);

  const checkinFrequency = db
    .prepare(
      `SELECT strftime('%Y-W%W', checkin_date) as week, COUNT(*) as checkins
       FROM emotional_checkins
       WHERE user_id = ? AND checkin_date BETWEEN ? AND ?
       GROUP BY week ORDER BY week ASC`
    )
    .all(userId, from, to);

  const interventionStats = db
    .prepare(
      `SELECT date(created_at) as date,
              COUNT(*) as completed,
              ROUND(AVG(initial_intensity), 1) as avgBefore,
              ROUND(AVG(final_intensity), 1) as avgAfter
       FROM intervention_sessions
       WHERE user_id = ? AND date(created_at) BETWEEN ? AND ?
       GROUP BY date(created_at) ORDER BY date ASC`
    )
    .all(userId, from, to);

  const jomoParticipation = db
    .prepare(
      `SELECT c.category,
              SUM(CASE WHEN jc.status = 'completed' THEN 1 ELSE 0 END) as completed,
              SUM(CASE WHEN jc.status = 'skipped' THEN 1 ELSE 0 END) as skipped
       FROM jomo_completions jc
       JOIN jomo_challenges c ON c.id = jc.challenge_id
       WHERE jc.user_id = ? AND date(jc.created_at) BETWEEN ? AND ?
       GROUP BY c.category ORDER BY completed DESC`
    )
    .all(userId, from, to);

  const goalProgress = db
    .prepare(
      `SELECT id, title, category, progress, status
       FROM personal_goals
       WHERE user_id = ?
       ORDER BY progress DESC LIMIT 10`
    )
    .all(userId);

  res.json({
    range: { from, to },
    moodTrends,
    fomoIntensityTrends,
    triggerDistribution,
    checkinFrequency,
    interventionStats,
    jomoParticipation,
    goalProgress,
  });
});

// ===========================================================================
// 11. WEEKLY INSIGHTS (Observed Patterns vs AI Interpretation)
// ===========================================================================
router.get('/insights', (req: AuthRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM weekly_insights WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`)
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    insights: rows.map((r) => ({
      id: r.id,
      periodStart: r.period_start,
      periodEnd: r.period_end,
      observedPatterns: JSON.parse(r.observed_patterns_json as string),
      interpretation: JSON.parse(r.ai_interpretation_json as string),
      source: r.source,
      createdAt: r.created_at,
    })),
  });
});

router.post('/insights/generate', async (req: AuthRequest, res) => {
  const db = getDb();
  const userId = req.user!.id;
  const periodEnd = todayIso();
  const periodStart = daysAgoIso(6);
  const priorEnd = daysAgoIso(7);
  const priorStart = daysAgoIso(13);

  const checkinAgg = db
    .prepare(
      `SELECT COUNT(*) as count, AVG(emotional_intensity) as avgEmo, AVG(comparison_level) as avgComp
       FROM emotional_checkins WHERE user_id = ? AND checkin_date BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number; avgEmo: number | null; avgComp: number | null };

  const fomoAgg = db
    .prepare(
      `SELECT COUNT(*) as count, AVG(intensity) as avgInt
       FROM fomo_events WHERE user_id = ? AND event_date BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number; avgInt: number | null };

  const priorFomoAgg = db
    .prepare(
      `SELECT AVG(intensity) as avgInt
       FROM fomo_events WHERE user_id = ? AND event_date BETWEEN ? AND ?`
    )
    .get(userId, priorStart, priorEnd) as { avgInt: number | null };

  const topTriggers = db
    .prepare(
      `SELECT category, COUNT(*) as count
       FROM fomo_events WHERE user_id = ? AND event_date BETWEEN ? AND ?
       GROUP BY category ORDER BY count DESC LIMIT 4`
    )
    .all(userId, periodStart, periodEnd) as Array<{ category: string; count: number }>;

  const interventionAgg = db
    .prepare(
      `SELECT COUNT(*) as count, AVG(initial_intensity - final_intensity) as avgReduction
       FROM intervention_sessions WHERE user_id = ? AND date(created_at) BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number; avgReduction: number | null };

  const jomoAgg = db
    .prepare(
      `SELECT COUNT(*) as count FROM jomo_completions
       WHERE user_id = ? AND status = 'completed' AND date(created_at) BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number };

  const goalsAgg = db
    .prepare(`SELECT COUNT(*) as count FROM personal_goals WHERE user_id = ? AND status = 'active'`)
    .get(userId) as { count: number };

  const milestonesAgg = db
    .prepare(
      `SELECT COUNT(*) as count FROM goal_milestones
       WHERE user_id = ? AND is_completed = 1 AND date(completed_at) BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number };

  const achAgg = db
    .prepare(
      `SELECT COUNT(*) as count FROM achievements WHERE user_id = ? AND achieved_date BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number };

  const breaksAgg = db
    .prepare(
      `SELECT COUNT(*) as count FROM digital_wellness_logs
       WHERE user_id = ? AND log_type = 'break' AND break_completed = 1 AND log_date BETWEEN ? AND ?`
    )
    .get(userId, periodStart, periodEnd) as { count: number };

  const observed: ObservedWeeklyData = {
    periodStart,
    periodEnd,
    checkinCount: checkinAgg.count,
    avgEmotionalIntensity: checkinAgg.avgEmo !== null ? Number(checkinAgg.avgEmo.toFixed(1)) : null,
    avgComparisonLevel: checkinAgg.avgComp !== null ? Number(checkinAgg.avgComp.toFixed(1)) : null,
    fomoEventCount: fomoAgg.count,
    avgFomoIntensity: fomoAgg.avgInt !== null ? Number(fomoAgg.avgInt.toFixed(1)) : null,
    priorPeriodAvgFomoIntensity: priorFomoAgg.avgInt !== null ? Number(priorFomoAgg.avgInt.toFixed(1)) : null,
    topTriggers,
    interventionsCompleted: interventionAgg.count,
    avgIntensityReduction:
      interventionAgg.avgReduction !== null ? Number(interventionAgg.avgReduction.toFixed(1)) : null,
    jomoCompletedCount: jomoAgg.count,
    activeGoalsCount: goalsAgg.count,
    completedMilestonesCount: milestonesAgg.count,
    achievementsLoggedCount: achAgg.count,
    digitalBreaksCompleted: breaksAgg.count,
  };

  const interpretation = await generateWeeklyInterpretation(userId, observed, req.user!.aiConsent);
  const id = generateId('ins');

  db.prepare(
    `INSERT INTO weekly_insights (id, user_id, period_start, period_end, observed_patterns_json, ai_interpretation_json, source)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    periodStart,
    periodEnd,
    JSON.stringify(observed),
    JSON.stringify(interpretation),
    interpretation.source
  );

  res.status(201).json({
    insight: {
      id,
      periodStart,
      periodEnd,
      observedPatterns: observed,
      interpretation,
      source: interpretation.source,
      createdAt: new Date().toISOString(),
    },
  });
});

export default router;
