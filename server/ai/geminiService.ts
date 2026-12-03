import { GoogleGenAI, Type } from '@google/genai';
import { getDb } from '../db/database.ts';
import { generateId } from '../security/auth.ts';

export const FOMO_CATEGORIES = [
  'Career',
  'Education',
  'Relationships',
  'Friendships',
  'Lifestyle',
  'Money',
  'Social media',
  'Travel',
  'Achievements',
  'General comparison',
] as const;

export type FomoCategory = (typeof FOMO_CATEGORIES)[number];

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

function getConfiguredModel(): string {
  const configured = (process.env.GEMINI_MODEL || '').trim();
  if (!configured || DEPRECATED_MODELS.has(configured)) {
    return 'gemini-4-hydrogen';
  }
  return configured;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const CRISIS_PATTERNS = [
  /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|wish\s+i\s+were\s+dead|suicid(e|al)|self[\s-]?harm|hurt\s+myself|cutting\s+myself|no\s+reason\s+to\s+live|overdose)\b/i,
];

export function detectCrisisMessage(text: string): boolean {
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text));
}

export const CRISIS_SUPPORT_RESPONSE = [
  "It sounds like you are carrying a really heavy amount of pain right now, and you do not have to hold it alone. UNFOMO is a behavioural reflection tool and cannot provide crisis support or emergency care, so please reach out to someone trained to help right now:",
  '',
  '• United States & Canada: Call or text 988 (Suicide & Crisis Lifeline, 24/7, free and confidential)',
  '• United Kingdom: Call 111 (NHS mental health) or 116 123 (Samaritans)',
  '• Australia: Call 13 11 14 (Lifeline)',
  '• International directory: https://findahelpline.com (free, confidential local support worldwide)',
  '• Immediate physical danger: Call your local emergency services (911, 999, 112) or go to the nearest emergency room.',
  '',
  'If you can, consider texting a trusted friend, family member, or counselor to let them sit with you right now.',
].join('\n');

export function getAiUsageStatus(userId: string): { usedToday: number; dailyLimit: number; remaining: number } {
  const db = getDb();
  const dailyLimit = Math.max(5, Number(process.env.AI_DAILY_LIMIT) || 40);
  const today = new Date().toISOString().slice(0, 10);
  const row = db
    .prepare(`SELECT COUNT(*) as count FROM ai_usage_logs WHERE user_id = ? AND usage_date = ?`)
    .get(userId, today) as { count: number };
  const usedToday = row?.count ?? 0;
  return {
    usedToday,
    dailyLimit,
    remaining: Math.max(0, dailyLimit - usedToday),
  };
}

export function recordAiUsage(userId: string, feature: string, source: 'gemini' | 'fallback' | 'crisis'): void {
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO ai_usage_logs (id, user_id, feature, source, usage_date) VALUES (?, ?, ?, ?, ?)`
  ).run(generateId('aiu'), userId, feature, source, today);
}

// ---------------------------------------------------------------------------
// Deterministic Classification Fallback
// ---------------------------------------------------------------------------
function deterministicCategorise(text: string): { category: FomoCategory; reason: string } {
  const lower = text.toLowerCase();
  const rules: Array<{ category: FomoCategory; keywords: string[]; reason: string }> = [
    {
      category: 'Career',
      keywords: ['intern', 'internship', 'job', 'promotion', 'linkedin', 'offer', 'startup', 'career', 'resume', 'interview', 'laid off', 'hired', 'manager'],
      reason: 'Mentions career milestones, hiring, or professional comparison.',
    },
    {
      category: 'Education',
      keywords: ['college', 'university', 'exam', 'gpa', 'degree', 'grad school', 'thesis', 'classmate', 'course', 'study', 'scholarship'],
      reason: 'Centers on academic timelines, coursework, or classmates.',
    },
    {
      category: 'Money',
      keywords: ['salary', 'money', 'rich', 'afford', 'house', 'apartment', 'rent', 'invest', 'savings', 'income', 'net worth', 'car', 'expensive'],
      reason: 'Focuses on income, purchasing power, or financial milestones.',
    },
    {
      category: 'Relationships',
      keywords: ['dating', 'partner', 'married', 'engaged', 'wedding', 'boyfriend', 'girlfriend', 'single', 'romance', 'couple', 'anniversary'],
      reason: 'Relates to romantic milestones or partnership comparisons.',
    },
    {
      category: 'Friendships',
      keywords: ['friends', 'group chat', 'invited', 'hangout', 'party', 'weekend plans', 'left out', 'reunion', 'dinner without'],
      reason: 'Involves social plans, belonging, or feeling left out among peers.',
    },
    {
      category: 'Travel',
      keywords: ['trip', 'vacation', 'flight', 'europe', 'beach', 'abroad', 'passport', 'travel', 'holiday', 'resort'],
      reason: 'Triggered by travel updates or trips others are taking.',
    },
    {
      category: 'Social media',
      keywords: ['instagram', 'tiktok', 'scroll', 'feed', 'story', 'stories', 'reels', 'followers', 'likes', 'posting', 'viral'],
      reason: 'Triggered directly while browsing social feeds or online updates.',
    },
    {
      category: 'Lifestyle',
      keywords: ['aesthetic', 'routine', 'gym', 'fitness', 'wardrobe', 'lifestyle', 'luxury', 'home', 'morning routine', 'wellness'],
      reason: 'Reflects comparison around day-to-day lifestyle or appearance.',
    },
    {
      category: 'Achievements',
      keywords: ['award', 'trophy', 'published', 'launched', 'milestone', 'accomplish', 'success', 'winner', 'achieved', 'behind'],
      reason: 'Centers on visible achievements or feeling behind on life milestones.',
    },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return { category: rule.category, reason: rule.reason };
    }
  }
  return {
    category: 'General comparison',
    reason: 'Reflects a broader sense of measuring your current chapter against others.',
  };
}

export interface CategoriseResult {
  category: FomoCategory;
  confidenceNote: string;
  suggestedReflection: string;
  source: 'gemini' | 'fallback';
  aiUnavailable: boolean;
  notice: string | null;
}

export async function categoriseFomoEvent(
  userId: string,
  input: { whatHappened: string; thoughts: string; triggerSource?: string; allowAi?: boolean }
): Promise<CategoriseResult> {
  const combined = `${input.whatHappened} ${input.thoughts} ${input.triggerSource || ''}`.trim();
  const fallback = deterministicCategorise(combined);

  if (input.allowAi === false) {
    return {
      category: fallback.category,
      confidenceNote: fallback.reason,
      suggestedReflection: 'Notice what specific detail caught your attention and whether it shows the full picture.',
      source: 'fallback',
      aiUnavailable: false,
      notice: 'AI processing is turned off in your privacy settings; using structured local categorisation.',
    };
  }

  const ai = createGeminiClient();
  if (!ai) {
    recordAiUsage(userId, 'categorise', 'fallback');
    return {
      category: fallback.category,
      confidenceNote: fallback.reason,
      suggestedReflection: 'Notice what specific detail caught your attention and whether it shows the full picture.',
      source: 'fallback',
      aiUnavailable: true,
      notice: 'Gemini AI is currently unavailable; structured rule-based categorisation was applied instead.',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: getConfiguredModel(),
      contents: `Classify this behavioural reflection into exactly one category from [${FOMO_CATEGORIES.join(', ')}].
What happened: ${input.whatHappened}
Trigger source: ${input.triggerSource || 'Not specified'}
Thoughts: ${input.thoughts}
Remember: Do not diagnose. Keep the note empathetic, concise, and strictly grounded in what the user wrote.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING, description: 'One of the 10 allowed FOMO trigger categories.' },
            confidenceNote: { type: Type.STRING, description: 'One short sentence explaining why this category fits.' },
            suggestedReflection: { type: Type.STRING, description: 'One calm behavioural reflection prompt.' },
          },
          required: ['category', 'confidenceNote', 'suggestedReflection'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      category?: string;
      confidenceNote?: string;
      suggestedReflection?: string;
    };
    const matched = FOMO_CATEGORIES.find(
      (c) => c.toLowerCase() === (parsed.category || '').toLowerCase()
    );
    recordAiUsage(userId, 'categorise', 'gemini');
    return {
      category: matched || fallback.category,
      confidenceNote: parsed.confidenceNote || fallback.reason,
      suggestedReflection:
        parsed.suggestedReflection ||
        'What part of this situation belongs to your actual priorities right now?',
      source: 'gemini',
      aiUnavailable: false,
      notice: null,
    };
  } catch (err) {
    console.error('Gemini categorise error:', err instanceof Error ? err.message : 'unknown');
    recordAiUsage(userId, 'categorise', 'fallback');
    return {
      category: fallback.category,
      confidenceNote: fallback.reason,
      suggestedReflection: 'Notice what specific detail caught your attention and whether it shows the full picture.',
      source: 'fallback',
      aiUnavailable: true,
      notice: 'Gemini AI could not be reached right now; structured rule-based categorisation was used.',
    };
  }
}

// ---------------------------------------------------------------------------
// Signature Feature: AI Reality Check (with Deterministic Fallback)
// ---------------------------------------------------------------------------
export interface RealityCheckResult {
  isCrisis: boolean;
  crisisMessage?: string;
  situationSummary: string;
  comparisonTrigger: FomoCategory;
  observableFacts: string[];
  assumptions: string[];
  possibleThinkingPatterns: string[];
  balancedPerspective: string;
  realisticNextAction: string;
  reflectionQuestion: string;
  source: 'gemini' | 'fallback' | 'crisis';
  aiUnavailable: boolean;
  notice: string | null;
}

function buildDeterministicRealityCheck(thought: string, context?: string): RealityCheckResult {
  const { category } = deterministicCategorise(`${thought} ${context || ''}`);
  const lower = thought.toLowerCase();

  const patterns: string[] = [];
  if (/\b(everyone|everybody|all my|no one|nobody|always|never)\b/.test(lower)) {
    patterns.push('All-or-nothing generalization (treating a visible sample as "everyone")');
  }
  if (/\b(wasting|behind|failing|loser|too late|ruined|nowhere)\b/.test(lower)) {
    patterns.push('Harsh self-labeling or magnifying the gap between your pace and others');
  }
  if (/\b(should|must|supposed to)\b/.test(lower)) {
    patterns.push('Rigid timeline expectations ("should" rules about where you ought to be)');
  }
  if (patterns.length === 0) {
    patterns.push('Highlight-reel comparison (comparing your full behind-the-scenes reality to someone else’s visible outcome)');
  }

  const actionByCategory: Record<FomoCategory, string> = {
    Career: 'Spend 20 uninterrupted minutes on one small skill, portfolio piece, or tailored application that fits your actual direction.',
    Education: 'Pick one concrete study or learning objective for today and measure success solely by completing that block.',
    Relationships: 'Invest 15 minutes today nurturing a connection or personal routine that makes you feel genuinely grounded.',
    Friendships: 'Reach out directly to one friend you enjoy talking to instead of passively watching group updates.',
    Lifestyle: 'Step away from feeds for 30 minutes and do one small offline ritual that feels restoring to you.',
    Money: 'Review one realistic financial habit within your control this month rather than comparing end results.',
    'Social media': 'Close the feed for the next hour and note how your mood shifts after stepping back.',
    Travel: 'Plan one simple, affordable local outing or mini-break you can look forward to this week.',
    Achievements: 'Write down two milestones you reached over the past 6 months that once felt difficult.',
    'General comparison': 'Write one concrete 15-minute step you can take today toward a goal that genuinely matters to you.',
  };

  return {
    isCrisis: false,
    situationSummary:
      'You are noticing a painful gap between where you feel you are right now and what you are seeing around you. That discomfort is understandable—comparison tends to spike when we care deeply about our future.',
    comparisonTrigger: category,
    observableFacts: [
      'You observed updates or outcomes from people around you that triggered worry about your own progress.',
      'You are seeing selected public snapshots, not the hidden rejections, timing, or support systems behind them.',
      'Your own timeline and next step are still open and active today.',
    ],
    assumptions: [
      'Assuming "everyone" else is ahead when you are mostly noticing the loudest or most visible announcements.',
      'Assuming that moving at a different pace means your current effort is wasted.',
    ],
    possibleThinkingPatterns: patterns,
    balancedPerspective:
      'Seeing others hit milestones can stir real urgency, yet someone else’s visible outcome does not erase your capability or close your path. Progress rarely unfolds on a synchronized schedule.',
    realisticNextAction: actionByCategory[category],
    reflectionQuestion:
      'If nobody else’s timeline were visible this week, what single next step would feel genuinely worthwhile for you?',
    source: 'fallback',
    aiUnavailable: true,
    notice: 'Gemini AI is currently unavailable; showing UNFOMO’s structured offline behavioural reflection guide.',
  };
}

export async function runRealityCheck(
  userId: string,
  input: { thought: string; context?: string; intensity?: number; allowAi?: boolean }
): Promise<RealityCheckResult> {
  if (detectCrisisMessage(`${input.thought} ${input.context || ''}`)) {
    recordAiUsage(userId, 'reality_check', 'crisis');
    return {
      isCrisis: true,
      crisisMessage: CRISIS_SUPPORT_RESPONSE,
      situationSummary: 'Safety support resources',
      comparisonTrigger: 'General comparison',
      observableFacts: [],
      assumptions: [],
      possibleThinkingPatterns: [],
      balancedPerspective: CRISIS_SUPPORT_RESPONSE,
      realisticNextAction: 'Reach out to a trusted person or crisis helpline right now.',
      reflectionQuestion: 'Who is one safe person or support line you can contact in the next few minutes?',
      source: 'crisis',
      aiUnavailable: false,
      notice: null,
    };
  }

  const fallback = buildDeterministicRealityCheck(input.thought, input.context);

  if (input.allowAi === false) {
    return {
      ...fallback,
      aiUnavailable: false,
      notice: 'AI processing is disabled in your privacy settings; using UNFOMO’s local structured reflection guide.',
    };
  }

  const usage = getAiUsageStatus(userId);
  if (usage.remaining <= 0) {
    return {
      ...fallback,
      aiUnavailable: true,
      notice: `You have reached your daily AI reflection limit (${usage.dailyLimit}/day). Showing the offline reflection guide instead.`,
    };
  }

  const ai = createGeminiClient();
  if (!ai) {
    recordAiUsage(userId, 'reality_check', 'fallback');
    return fallback;
  }

  try {
    const response = await ai.models.generateContent({
      model: getConfiguredModel(),
      contents: `User thought: "${input.thought}"
Additional context: "${input.context || 'None provided'}"
Self-reported emotional intensity: ${input.intensity ?? 'Not specified'}/10`,
      config: {
        systemInstruction: `You are UNFOMO's Behavioural Reality Check guide.
Your role: help people gently examine FOMO and social comparison through a grounded TRIGGER -> UNDERSTAND -> CHALLENGE -> ACT -> REFLECT lens.
Strict rules:
1. Validate the feeling without toxic positivity or generic motivational clichés.
2. NEVER clinically diagnose, claim to be a therapist/doctor, or use clinical labels as diagnoses.
3. NEVER invent facts about the user's friends, career, grades, finances, or life beyond what they stated.
4. Clearly separate observable facts from untested assumptions.
5. Mention possible cognitive thinking patterns gently as possibilities (non-diagnostic).
6. Offer one realistic, small, concrete next action and one thoughtful reflection question.
7. comparisonTrigger MUST be one of: ${FOMO_CATEGORIES.join(', ')}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            situationSummary: { type: Type.STRING },
            comparisonTrigger: { type: Type.STRING },
            observableFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
            assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            possibleThinkingPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
            balancedPerspective: { type: Type.STRING },
            realisticNextAction: { type: Type.STRING },
            reflectionQuestion: { type: Type.STRING },
          },
          required: [
            'situationSummary',
            'comparisonTrigger',
            'observableFacts',
            'assumptions',
            'possibleThinkingPatterns',
            'balancedPerspective',
            'realisticNextAction',
            'reflectionQuestion',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<RealityCheckResult>;
    const validTrigger =
      FOMO_CATEGORIES.find(
        (c) => c.toLowerCase() === (parsed.comparisonTrigger || '').toLowerCase()
      ) || fallback.comparisonTrigger;

    recordAiUsage(userId, 'reality_check', 'gemini');
    return {
      isCrisis: false,
      situationSummary: parsed.situationSummary || fallback.situationSummary,
      comparisonTrigger: validTrigger,
      observableFacts: parsed.observableFacts?.length ? parsed.observableFacts : fallback.observableFacts,
      assumptions: parsed.assumptions?.length ? parsed.assumptions : fallback.assumptions,
      possibleThinkingPatterns: parsed.possibleThinkingPatterns?.length
        ? parsed.possibleThinkingPatterns
        : fallback.possibleThinkingPatterns,
      balancedPerspective: parsed.balancedPerspective || fallback.balancedPerspective,
      realisticNextAction: parsed.realisticNextAction || fallback.realisticNextAction,
      reflectionQuestion: parsed.reflectionQuestion || fallback.reflectionQuestion,
      source: 'gemini',
      aiUnavailable: false,
      notice: null,
    };
  } catch (err) {
    console.error('Gemini reality check error:', err instanceof Error ? err.message : 'unknown');
    recordAiUsage(userId, 'reality_check', 'fallback');
    return {
      ...fallback,
      aiUnavailable: true,
      notice: 'Gemini AI could not respond right now; showing UNFOMO’s offline behavioural reflection guide instead.',
    };
  }
}

// ---------------------------------------------------------------------------
// Conversational AI Companion
// ---------------------------------------------------------------------------
export interface CompanionReplyResult {
  reply: string;
  isCrisis: boolean;
  source: 'gemini' | 'fallback' | 'crisis';
  aiUnavailable: boolean;
  notice: string | null;
}

export async function generateCompanionReply(
  userId: string,
  input: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    rememberContext: boolean;
    allowAi: boolean;
  }
): Promise<CompanionReplyResult> {
  if (detectCrisisMessage(input.message)) {
    recordAiUsage(userId, 'companion', 'crisis');
    return {
      reply: CRISIS_SUPPORT_RESPONSE,
      isCrisis: true,
      source: 'crisis',
      aiUnavailable: false,
      notice: null,
    };
  }

  const { category } = deterministicCategorise(input.message);
  const fallbackReply = [
    `It makes complete sense that this is weighing on you right now—especially around ${category.toLowerCase()}. When comparison flares up, our mind often treats a few visible updates as proof that we are falling behind.`,
    '',
    'A few grounded questions we can explore together:',
    '1. What specific moment or update sparked this feeling today?',
    '2. Which part of what you are thinking is an observable fact, and which part is an assumption about what it means for your future?',
    '3. What is one small, manageable step you can take at your own pace over the next 24 hours?',
  ].join('\n');

  if (!input.allowAi) {
    return {
      reply: fallbackReply,
      isCrisis: false,
      source: 'fallback',
      aiUnavailable: false,
      notice: 'External AI processing is paused in your privacy settings; showing a structured reflection prompt.',
    };
  }

  const usage = getAiUsageStatus(userId);
  if (usage.remaining <= 0) {
    return {
      reply: fallbackReply,
      isCrisis: false,
      source: 'fallback',
      aiUnavailable: true,
      notice: `Daily AI limit reached (${usage.dailyLimit}/day). Showing offline reflection guidance.`,
    };
  }

  const ai = createGeminiClient();
  if (!ai) {
    recordAiUsage(userId, 'companion', 'fallback');
    return {
      reply: fallbackReply,
      isCrisis: false,
      source: 'fallback',
      aiUnavailable: true,
      notice: 'Gemini AI is currently unavailable; showing an offline behavioural reflection response.',
    };
  }

  try {
    const contextMessages = input.rememberContext ? input.history.slice(-10) : [];
    const transcript = contextMessages
      .map((m) => `${m.role === 'user' ? 'User' : 'Companion'}: ${m.content}`)
      .join('\n\n');

    const prompt = transcript
      ? `Previous conversation context (user consented to remember context):\n${transcript}\n\nLatest user message:\n${input.message}`
      : `User message (stateless mode; do not assume prior messages):\n${input.message}`;

    const response = await ai.models.generateContent({
      model: getConfiguredModel(),
      contents: prompt,
      config: {
        systemInstruction: `You are the UNFOMO Companion, an empathetic, calm behavioural wellness reflection partner.
Core rules:
- Help users unpack FOMO, social comparison, career anxiety, lifestyle pressure, relationship insecurity, financial comparison, and digital habits.
- Move naturally with the user through TRIGGER -> UNDERSTAND -> CHALLENGE -> ACT -> REFLECT.
- Be warm, grounded, and conversational (2-3 concise paragraphs or short bullet points). Avoid generic motivational slogans.
- NEVER claim to be a therapist, psychologist, doctor, or substitute for professional mental healthcare.
- NEVER invent details about the user's life, friends, or accomplishments.
- End with one thoughtful, low-pressure reflection question or small optional action.`,
      },
    });

    const text = (response.text || '').trim();
    if (!text) throw new Error('Empty AI response');

    recordAiUsage(userId, 'companion', 'gemini');
    return {
      reply: text,
      isCrisis: false,
      source: 'gemini',
      aiUnavailable: false,
      notice: null,
    };
  } catch (err) {
    console.error('Gemini companion error:', err instanceof Error ? err.message : 'unknown');
    recordAiUsage(userId, 'companion', 'fallback');
    return {
      reply: fallbackReply,
      isCrisis: false,
      source: 'fallback',
      aiUnavailable: true,
      notice: 'Gemini AI could not be reached right now; showing an offline behavioural reflection response.',
    };
  }
}

// ---------------------------------------------------------------------------
// Weekly Insights Interpretation (Aggregated Data Only)
// ---------------------------------------------------------------------------
export interface ObservedWeeklyData {
  periodStart: string;
  periodEnd: string;
  checkinCount: number;
  avgEmotionalIntensity: number | null;
  avgComparisonLevel: number | null;
  fomoEventCount: number;
  avgFomoIntensity: number | null;
  priorPeriodAvgFomoIntensity: number | null;
  topTriggers: Array<{ category: string; count: number }>;
  interventionsCompleted: number;
  avgIntensityReduction: number | null;
  jomoCompletedCount: number;
  activeGoalsCount: number;
  completedMilestonesCount: number;
  achievementsLoggedCount: number;
  digitalBreaksCompleted: number;
}

export interface WeeklyInterpretation {
  summary: string;
  positiveDevelopments: string[];
  areasForAttention: string[];
  nextWeekSuggestions: string[];
  source: 'gemini' | 'fallback';
  aiUnavailable: boolean;
  notice: string | null;
}

function buildDeterministicWeeklyInterpretation(data: ObservedWeeklyData): WeeklyInterpretation {
  const hasAnyData =
    data.checkinCount +
      data.fomoEventCount +
      data.interventionsCompleted +
      data.jomoCompletedCount +
      data.achievementsLoggedCount >
    0;

  if (!hasAnyData) {
    return {
      summary:
        'There are not enough logged records in this date window yet to identify weekly behavioural patterns. Start with one brief emotional check-in or FOMO reflection to build your personal baseline.',
      positiveDevelopments: ['You opened your weekly review—creating space to check in with your own pace is a strong starting point.'],
      areasForAttention: ['No check-ins, FOMO events, or JOMO activities were recorded during this period.'],
      nextWeekSuggestions: [
        'Log two quick emotional check-ins on different days next week.',
        'Try one short 10-minute JOMO challenge to establish an offline baseline.',
      ],
      source: 'fallback',
      aiUnavailable: false,
      notice: 'Insufficient logged records for AI interpretation; showing a baseline summary.',
    };
  }

  const positives: string[] = [];
  if (data.checkinCount > 0) {
    positives.push(`You completed ${data.checkinCount} emotional check-in${data.checkinCount === 1 ? '' : 's'}, building awareness of your daily patterns.`);
  }
  if (data.interventionsCompleted > 0) {
    const deltaNote =
      data.avgIntensityReduction !== null && data.avgIntensityReduction > 0
        ? ` with an average intensity drop of ${data.avgIntensityReduction.toFixed(1)} points`
        : '';
    positives.push(`You used ${data.interventionsCompleted} guided grounding intervention${data.interventionsCompleted === 1 ? '' : 's'}${deltaNote}.`);
  }
  if (data.jomoCompletedCount > 0) {
    positives.push(`You completed ${data.jomoCompletedCount} JOMO activit${data.jomoCompletedCount === 1 ? 'y' : 'ies'} focused on enjoying your own pace.`);
  }
  if (data.achievementsLoggedCount > 0 || data.completedMilestonesCount > 0) {
    positives.push(`You documented ${data.achievementsLoggedCount} personal achievement(s) and ${data.completedMilestonesCount} goal milestone(s).`);
  }
  if (positives.length === 0) {
    positives.push('You stayed engaged with reflecting on your experiences rather than letting comparison go unexamined.');
  }

  const attention: string[] = [];
  if (data.topTriggers.length > 0) {
    attention.push(
      `"${data.topTriggers[0].category}" appeared most often among your recorded triggers (${data.topTriggers[0].count} time${data.topTriggers[0].count === 1 ? '' : 's'}).`
    );
  }
  if (data.avgFomoIntensity !== null && data.avgFomoIntensity >= 7) {
    attention.push(`Average reported FOMO intensity was elevated at ${data.avgFomoIntensity.toFixed(1)}/10.`);
  }
  if (data.avgComparisonLevel !== null && data.avgComparisonLevel >= 6.5) {
    attention.push(`Comparison feelings during check-ins averaged ${data.avgComparisonLevel.toFixed(1)}/10.`);
  }
  if (attention.length === 0) {
    attention.push('Reported comparison intensity stayed moderate across your logged entries—continue noting subtle triggers early.');
  }

  const suggestions: string[] = [
    data.topTriggers.length > 0
      ? `When "${data.topTriggers[0].category}" comparison shows up next week, pause for one Reality Check before reacting.`
      : 'Keep logging brief emotional check-ins to spot which parts of your week feel calmest.',
    data.digitalBreaksCompleted === 0
      ? 'Experiment with one intentional 30-minute digital break and note how your mood shifts before and after.'
      : 'Build on your digital break habit by scheduling one repeatable offline block next week.',
    'Review one active personal goal and break its next step into a 20-minute milestone.',
  ];

  const intensityComparison =
    data.avgFomoIntensity !== null && data.priorPeriodAvgFomoIntensity !== null
      ? ` Average FOMO intensity shifted from ${data.priorPeriodAvgFomoIntensity.toFixed(1)} to ${data.avgFomoIntensity.toFixed(1)} compared with the prior week (observed self-reports only, not causal proof).`
      : '';

  return {
    summary: `Across ${data.periodStart} to ${data.periodEnd}, you logged ${data.checkinCount} emotional check-in(s), ${data.fomoEventCount} FOMO reflection(s), and ${data.jomoCompletedCount} JOMO activity completion(s).${intensityComparison}`,
    positiveDevelopments: positives,
    areasForAttention: attention,
    nextWeekSuggestions: suggestions,
    source: 'fallback',
    aiUnavailable: true,
    notice: 'Showing UNFOMO’s structured deterministic summary computed directly from your logged records.',
  };
}

export async function generateWeeklyInterpretation(
  userId: string,
  observed: ObservedWeeklyData,
  allowAi: boolean
): Promise<WeeklyInterpretation> {
  const fallback = buildDeterministicWeeklyInterpretation(observed);
  const totalRecords =
    observed.checkinCount +
    observed.fomoEventCount +
    observed.interventionsCompleted +
    observed.jomoCompletedCount +
    observed.achievementsLoggedCount;

  if (totalRecords === 0) {
    return { ...fallback, aiUnavailable: false };
  }

  if (!allowAi) {
    return {
      ...fallback,
      aiUnavailable: false,
      notice: 'External AI processing is disabled in your privacy settings; showing a local structured summary.',
    };
  }

  const ai = createGeminiClient();
  if (!ai) {
    recordAiUsage(userId, 'weekly_insights', 'fallback');
    return {
      ...fallback,
      aiUnavailable: true,
      notice: 'Gemini AI is currently unavailable; showing UNFOMO’s deterministic weekly summary based on your records.',
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: getConfiguredModel(),
      contents: `Generate a calm weekly behavioural reflection from ONLY these aggregated user records (never invent missing numbers or claim causation from correlation):
${JSON.stringify(observed, null, 2)}`,
      config: {
        systemInstruction: `You are UNFOMO's weekly behavioural insights writer.
Rules:
- Rely strictly on the provided aggregated metrics. Never invent facts, events, or missing numbers.
- Never claim clinical diagnosis or causation from simple correlations.
- Use warm, clear, non-judgmental language.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            positiveDevelopments: { type: Type.ARRAY, items: { type: Type.STRING } },
            areasForAttention: { type: Type.ARRAY, items: { type: Type.STRING } },
            nextWeekSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['summary', 'positiveDevelopments', 'areasForAttention', 'nextWeekSuggestions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<WeeklyInterpretation>;
    recordAiUsage(userId, 'weekly_insights', 'gemini');
    return {
      summary: parsed.summary || fallback.summary,
      positiveDevelopments: parsed.positiveDevelopments?.length
        ? parsed.positiveDevelopments
        : fallback.positiveDevelopments,
      areasForAttention: parsed.areasForAttention?.length
        ? parsed.areasForAttention
        : fallback.areasForAttention,
      nextWeekSuggestions: parsed.nextWeekSuggestions?.length
        ? parsed.nextWeekSuggestions
        : fallback.nextWeekSuggestions,
      source: 'gemini',
      aiUnavailable: false,
      notice: null,
    };
  } catch (err) {
    console.error('Gemini weekly insights error:', err instanceof Error ? err.message : 'unknown');
    recordAiUsage(userId, 'weekly_insights', 'fallback');
    return {
      ...fallback,
      aiUnavailable: true,
      notice: 'Gemini AI could not be reached right now; showing UNFOMO’s deterministic weekly summary instead.',
    };
  }
}

// ---------------------------------------------------------------------------
// Explicit Opt-In Journal Reflection (ONLY when user clicks Reflect)
// ---------------------------------------------------------------------------
export interface JournalReflectionResult {
  keyThemes: string[];
  gentlePerspective: string;
  reflectionPrompt: string;
  source: 'gemini' | 'fallback';
  aiUnavailable: boolean;
  notice: string | null;
}

export async function reflectOnJournalEntry(
  userId: string,
  entry: { title: string; content: string; category: string },
  allowAi: boolean
): Promise<JournalReflectionResult> {
  const { category } = deterministicCategorise(`${entry.title} ${entry.content}`);
  const fallback: JournalReflectionResult = {
    keyThemes: [entry.category, category],
    gentlePerspective:
      'Taking time to put your thoughts into private words creates distance between an emotion and your identity. Notice what feels steady underneath the immediate pressure.',
    reflectionPrompt: 'Looking back at what you wrote, what small act of kindness or clarity would serve you best tomorrow?',
    source: 'fallback',
    aiUnavailable: true,
    notice: 'Gemini AI is unavailable; showing a local reflection prompt.',
  };

  if (!allowAi) {
    return {
      ...fallback,
      aiUnavailable: false,
      notice: 'AI processing is turned off in your privacy settings.',
    };
  }

  const ai = createGeminiClient();
  if (!ai) {
    recordAiUsage(userId, 'journal_reflect', 'fallback');
    return fallback;
  }

  try {
    const response = await ai.models.generateContent({
      model: getConfiguredModel(),
      contents: `The user explicitly opted in to receive a gentle reflection on this single journal entry.
Title: ${entry.title}
Category: ${entry.category}
Content: ${entry.content}`,
      config: {
        systemInstruction:
          'Offer a brief, empathetic, non-clinical reflection strictly grounded in the journal entry. Do not diagnose or invent facts.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            keyThemes: { type: Type.ARRAY, items: { type: Type.STRING } },
            gentlePerspective: { type: Type.STRING },
            reflectionPrompt: { type: Type.STRING },
          },
          required: ['keyThemes', 'gentlePerspective', 'reflectionPrompt'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<JournalReflectionResult>;
    recordAiUsage(userId, 'journal_reflect', 'gemini');
    return {
      keyThemes: parsed.keyThemes?.length ? parsed.keyThemes : fallback.keyThemes,
      gentlePerspective: parsed.gentlePerspective || fallback.gentlePerspective,
      reflectionPrompt: parsed.reflectionPrompt || fallback.reflectionPrompt,
      source: 'gemini',
      aiUnavailable: false,
      notice: null,
    };
  } catch (err) {
    console.error('Gemini journal reflect error:', err instanceof Error ? err.message : 'unknown');
    recordAiUsage(userId, 'journal_reflect', 'fallback');
    return fallback;
  }
}
