import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

// Use isolated in-memory SQLite database and force deterministic fallback testing when key is absent
process.env.SQLITE_DB_PATH = ':memory:';
process.env.GEMINI_API_KEY = '';

import { createApiApp } from '../server/app.ts';
import { closeDb, getDb } from '../server/db/database.ts';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApiApp>['listen']>;

async function req(
  path: string,
  options: { method?: string; token?: string; body?: unknown; rawBody?: string } = {}
) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'UNFOMO-Client',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.body !== undefined || options.rawBody !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.rawBody !== undefined ? options.rawBody : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

describe('UNFOMO Full-Stack API & Security Test Suite', () => {
  let tokenA = '';
  let tokenB = '';
  let userAJournalId = '';
  let userAFomoId = '';
  let userACheckinId = '';
  let userAGoalId = '';
  let userAConvId = '';

  before(async () => {
    getDb();
    const app = createApiApp({ disableRateLimit: true });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    closeDb();
  });

  it('health check reports connected database', async () => {
    const res = await req('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
    assert.equal(res.json.database, 'connected');
  });

  it('blocks unauthenticated requests and malformed JSON payloads', async () => {
    const unauth = await req('/api/dashboard');
    assert.equal(unauth.status, 401);

    const invalidToken = await req('/api/dashboard', { token: 'invalid-token-123' });
    assert.equal(invalidToken.status, 401);

    const malformed = await req('/api/auth/login', { method: 'POST', rawBody: '{not-valid-json' });
    assert.equal(malformed.status, 400);
  });

  it('registers users, persists sessions, and supports password reset', async () => {
    const regA = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'alice@unfomo.test', password: 'Password123!', displayName: 'Alice' },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.json.token);
    tokenA = regA.json.token;

    const regB = await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'bob@unfomo.test', password: 'Password123!', displayName: 'Bob' },
    });
    assert.equal(regB.status, 201);
    tokenB = regB.json.token;

    const me = await req('/api/auth/me', { token: tokenA });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, 'alice@unfomo.test');

    // Password reset flow on a dedicated account
    await req('/api/auth/register', {
      method: 'POST',
      body: { email: 'reset@unfomo.test', password: 'OldPassword1!', displayName: 'ResetUser' },
    });
    const resetReq = await req('/api/auth/password-reset/request', {
      method: 'POST',
      body: { email: 'reset@unfomo.test' },
    });
    assert.equal(resetReq.status, 200);
    assert.ok(resetReq.json.localResetToken);

    const resetConf = await req('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: { token: resetReq.json.localResetToken, newPassword: 'NewPassword2!' },
    });
    assert.equal(resetConf.status, 200);

    const loginNew = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'reset@unfomo.test', password: 'NewPassword2!' },
    });
    assert.equal(loginNew.status, 200);
  });

  it('stores personalised onboarding responses', async () => {
    const res = await req('/api/auth/onboarding', {
      method: 'PUT',
      token: tokenA,
      body: {
        primaryConcerns: ['Career & internships', 'Social media highlight reels'],
        careerWorries: 'Feeling behind peers on internship timelines',
        preferredInterventionStyle: 'balanced',
      },
    });
    assert.equal(res.status, 200);

    const fetched = await req('/api/auth/onboarding', { token: tokenA });
    assert.equal(fetched.status, 200);
    assert.deepEqual(fetched.json.onboarding.primaryConcerns, [
      'Career & internships',
      'Social media highlight reels',
    ]);
  });

  it('records FOMO events, categorises, runs Reality Check fallback, and catches crisis messages', async () => {
    const cat = await req('/api/fomo/categorise', {
      method: 'POST',
      token: tokenA,
      body: {
        whatHappened: 'Saw classmates announcing summer internships on LinkedIn.',
        thoughts: 'I feel behind in my career.',
      },
    });
    assert.equal(cat.status, 200);
    assert.equal(cat.json.category, 'Career');
    assert.equal(cat.json.source, 'fallback');
    assert.equal(cat.json.aiUnavailable, true);

    const rc = await req('/api/fomo/reality-check', {
      method: 'POST',
      token: tokenA,
      body: {
        thought: "Everyone in my college is getting internships. I feel like I'm wasting my time.",
        intensity: 8,
      },
    });
    assert.equal(rc.status, 200);
    assert.equal(rc.json.isCrisis, false);
    assert.ok(rc.json.observableFacts.length > 0);
    assert.ok(rc.json.assumptions.length > 0);
    assert.ok(rc.json.realisticNextAction.length > 10);

    const crisis = await req('/api/fomo/reality-check', {
      method: 'POST',
      token: tokenA,
      body: { thought: 'I feel hopeless and want to end my life.' },
    });
    assert.equal(crisis.status, 200);
    assert.equal(crisis.json.isCrisis, true);
    assert.match(crisis.json.crisisMessage, /988/);

    const created = await req('/api/fomo', {
      method: 'POST',
      token: tokenA,
      body: {
        whatHappened: 'Saw internship posts',
        triggerSource: 'LinkedIn',
        influencedBy: 'Classmates',
        thoughts: 'I am falling behind',
        emotion: 'Anxious',
        intensity: 7,
        actionAfter: 'Closed laptop and walked outside',
        category: 'Career',
        categorisationMethod: 'fallback',
      },
    });
    assert.equal(created.status, 201);
    userAFomoId = created.json.event.id;
  });

  it('supports multiple emotional check-ins per day without overwriting', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const c1 = await req('/api/checkins', {
      method: 'POST',
      token: tokenA,
      body: { mood: 'Restless', emotionalIntensity: 7, comparisonLevel: 6, checkinDate: today },
    });
    const c2 = await req('/api/checkins', {
      method: 'POST',
      token: tokenA,
      body: { mood: 'Grounded', emotionalIntensity: 4, comparisonLevel: 2, checkinDate: today },
    });
    assert.equal(c1.status, 201);
    assert.equal(c2.status, 201);
    assert.notEqual(c1.json.checkin.id, c2.json.checkin.id);
    userACheckinId = c1.json.checkin.id;

    const list = await req('/api/checkins', { token: tokenA });
    assert.equal(list.json.checkins.length, 2);
  });

  it('supports private journal CRUD and requires explicit consent for AI reflection', async () => {
    const created = await req('/api/journal', {
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Quiet Sunday Evening',
        content: 'Stepped away from feeds and cooked dinner slowly.',
        category: 'Gratitude',
        tags: ['rest', 'jomo'],
        gratitudeItems: ['Warm tea', 'Quiet evening'],
      },
    });
    assert.equal(created.status, 201);
    userAJournalId = created.json.entry.id;

    const noConsent = await req(`/api/journal/${userAJournalId}/reflect`, {
      method: 'POST',
      token: tokenA,
      body: { explicitConsent: false },
    });
    assert.equal(noConsent.status, 400);

    const search = await req('/api/journal?search=sunday', { token: tokenA });
    assert.equal(search.status, 200);
    assert.equal(search.json.entries.length, 1);
  });

  it('manages personal goals, milestones, achievements, JOMO, emergency resets, and digital wellness', async () => {
    const goal = await req('/api/journey/goals', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Finish portfolio case study', category: 'Career' },
    });
    assert.equal(goal.status, 201);
    userAGoalId = goal.json.goal.id;

    const ms = await req(`/api/journey/goals/${userAGoalId}/milestones`, {
      method: 'POST',
      token: tokenA,
      body: { title: 'Draft outline' },
    });
    assert.equal(ms.status, 201);

    await req(`/api/journey/milestones/${ms.json.milestone.id}`, {
      method: 'PATCH',
      token: tokenA,
      body: { isCompleted: true },
    });

    const ach = await req('/api/journey/achievements', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Completed outline without checking LinkedIn' },
    });
    assert.equal(ach.status, 201);

    const jomo = await req('/api/jomo', { token: tokenA });
    assert.equal(jomo.status, 200);
    assert.ok(jomo.json.challenges.length >= 10);

    const comp = await req('/api/jomo/action', {
      method: 'POST',
      token: tokenA,
      body: {
        challengeId: jomo.json.challenges[0].id,
        status: 'completed',
        reflectionNote: 'Felt much calmer.',
        feelingAfter: 'Rested',
      },
    });
    assert.equal(comp.status, 201);

    // Emergency reset without consent should not store
    const privateReset = await req('/api/interventions', {
      method: 'POST',
      token: tokenA,
      body: {
        triggerSituation: 'Saw travel photos',
        initialIntensity: 8,
        finalIntensity: 4,
        consentToStore: false,
      },
    });
    assert.equal(privateReset.status, 200);
    assert.equal(privateReset.json.stored, false);

    // Emergency reset with consent stores cleanly
    const storedReset = await req('/api/interventions', {
      method: 'POST',
      token: tokenA,
      body: {
        triggerSituation: 'Saw salary post',
        initialIntensity: 9,
        breathingCompleted: true,
        finalIntensity: 5,
        consentToStore: true,
      },
    });
    assert.equal(storedReset.status, 201);
    assert.equal(storedReset.json.stored, true);
    assert.equal(storedReset.json.intensityDelta, 4);

    // Digital wellness log
    const dw = await req('/api/digital-wellness', {
      method: 'POST',
      token: tokenA,
      body: {
        logType: 'break',
        platform: 'Instagram break',
        durationMinutes: 60,
        breakGoalMinutes: 60,
        breakCompleted: true,
        moodBefore: 'Restless',
        moodAfter: 'Calm',
      },
    });
    assert.equal(dw.status, 201);
  });

  it('persists AI Companion conversations and computes real analytics & weekly insights', async () => {
    const conv = await req('/api/companion/conversations', {
      method: 'POST',
      token: tokenA,
      body: { title: 'Career check-in', rememberContext: true },
    });
    assert.equal(conv.status, 201);
    userAConvId = conv.json.conversation.id;

    const msg = await req(`/api/companion/conversations/${userAConvId}/messages`, {
      method: 'POST',
      token: tokenA,
      body: { content: 'My classmates all seem ahead of me on internships.' },
    });
    assert.equal(msg.status, 201);
    assert.equal(msg.json.assistantMessage.role, 'assistant');

    const analytics = await req('/api/analytics?range=30d', { token: tokenA });
    assert.equal(analytics.status, 200);
    assert.ok(analytics.json.triggerDistribution.length >= 1);
    assert.ok(analytics.json.goalProgress.length >= 1);

    const insight = await req('/api/insights/generate', { method: 'POST', token: tokenA });
    assert.equal(insight.status, 201);
    assert.equal(insight.json.insight.observedPatterns.fomoEventCount, 1);
    assert.equal(insight.json.insight.observedPatterns.jomoCompletedCount, 1);
    assert.ok(insight.json.insight.interpretation.summary.length > 20);
  });

  it('enforces strict cross-user data isolation between User A and User B', async () => {
    // User B tries to read/modify/delete User A resources
    const bJournal = await req('/api/journal', { token: tokenB });
    assert.equal(bJournal.json.entries.length, 0);

    const bDeleteJournal = await req(`/api/journal/${userAJournalId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(bDeleteJournal.status, 404);

    const bDeleteFomo = await req(`/api/fomo/${userAFomoId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(bDeleteFomo.status, 404);

    const bEditCheckin = await req(`/api/checkins/${userACheckinId}`, {
      method: 'PATCH',
      token: tokenB,
      body: { mood: 'Hacked' },
    });
    assert.equal(bEditCheckin.status, 404);

    const bDeleteGoal = await req(`/api/journey/goals/${userAGoalId}`, {
      method: 'DELETE',
      token: tokenB,
    });
    assert.equal(bDeleteGoal.status, 404);

    const bReadConv = await req(`/api/companion/conversations/${userAConvId}/messages`, {
      token: tokenB,
    });
    assert.equal(bReadConv.status, 404);
  });

  it('exports personal data and deletes accounts permanently', async () => {
    const exp = await req('/api/auth/privacy/export', { token: tokenA });
    assert.equal(exp.status, 200);
    assert.equal(exp.json.profile.email, 'alice@unfomo.test');
    assert.equal(exp.json.journalEntries.length, 1);

    const delBadPw = await req('/api/auth/privacy/account', {
      method: 'DELETE',
      token: tokenB,
      body: { password: 'WrongPassword!' },
    });
    assert.equal(delBadPw.status, 401);

    const delOk = await req('/api/auth/privacy/account', {
      method: 'DELETE',
      token: tokenB,
      body: { password: 'Password123!' },
    });
    assert.equal(delOk.status, 200);

    const afterDel = await req('/api/auth/me', { token: tokenB });
    assert.equal(afterDel.status, 401);
  });
});
