import React, { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

const CATEGORIES = [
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

const EMOTIONS = [
  'Anxious',
  'Left out',
  'Restless',
  'Behind',
  'Envious',
  'Overwhelmed',
  'Self-critical',
  'Uncertain',
];

const EXAMPLE_THOUGHTS = [
  "Everyone in my college is getting internships. I feel like I'm wasting my time.",
  'My friends went on a weekend trip without me and I feel completely left out.',
  'People my age on LinkedIn seem miles ahead in salary and titles.',
];

interface RealityCheckData {
  isCrisis: boolean;
  crisisMessage?: string;
  situationSummary: string;
  comparisonTrigger: string;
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

interface FomoEventRow {
  id: string;
  what_happened: string;
  trigger_source: string;
  influenced_by: string;
  thoughts: string;
  emotion: string;
  intensity: number;
  action_after: string;
  category: string;
  categorisation_method: string;
  event_date: string;
  created_at: string;
}

interface TriggerFreq {
  category: string;
  count: number;
  avgIntensity: number;
}

export function FomoDetectorPage() {
  const [activeTab, setActiveTab] = useState<'reality-check' | 'record' | 'history'>('reality-check');

  // Reality Check state
  const [rcThought, setRcThought] = useState('');
  const [rcContext, setRcContext] = useState('');
  const [rcIntensity, setRcIntensity] = useState(7);
  const [rcLoading, setRcLoading] = useState(false);
  const [rcError, setRcError] = useState<string | null>(null);
  const [rcResult, setRcResult] = useState<RealityCheckData | null>(null);

  // Event Recorder state
  const [whatHappened, setWhatHappened] = useState('');
  const [triggerSource, setTriggerSource] = useState('');
  const [influencedBy, setInfluencedBy] = useState('');
  const [thoughts, setThoughts] = useState('');
  const [emotion, setEmotion] = useState('Anxious');
  const [intensity, setIntensity] = useState(6);
  const [actionAfter, setActionAfter] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Career');
  const [catMethod, setCatMethod] = useState<'manual' | 'ai' | 'fallback'>('manual');
  const [catNote, setCatNote] = useState<string | null>(null);
  const [catLoading, setCatLoading] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // History state
  const [events, setEvents] = useState<FomoEventRow[]>([]);
  const [frequency, setFrequency] = useState<TriggerFreq[]>([]);
  const [filterCategory, setFilterCategory] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);

  const loadHistory = async (cat = filterCategory) => {
    setLoadingHistory(true);
    try {
      const qs = cat ? `?category=${encodeURIComponent(cat)}` : '';
      const data = await apiRequest<{ events: FomoEventRow[]; frequency: TriggerFreq[] }>(
        `/api/fomo${qs}`
      );
      setEvents(data.events);
      setFrequency(data.frequency);
    } catch {
      // handled cleanly in UI
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory('');
  }, []);

  const handleRunRealityCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setRcError(null);
    setRcLoading(true);
    try {
      const res = await apiRequest<RealityCheckData>('/api/fomo/reality-check', {
        method: 'POST',
        body: { thought: rcThought, context: rcContext, intensity: rcIntensity },
      });
      setRcResult(res);
    } catch (err) {
      setRcError(err instanceof Error ? err.message : 'Unable to run Reality Check.');
    } finally {
      setRcLoading(false);
    }
  };

  const handleAiCategorise = async () => {
    if (whatHappened.trim().length < 3) {
      setFormError('Describe what happened first so we can suggest a category.');
      return;
    }
    setFormError(null);
    setCatLoading(true);
    try {
      const res = await apiRequest<{
        category: (typeof CATEGORIES)[number];
        confidenceNote: string;
        source: 'gemini' | 'fallback';
        notice: string | null;
      }>('/api/fomo/categorise', {
        method: 'POST',
        body: { whatHappened, thoughts, triggerSource },
      });
      setCategory(res.category);
      setCatMethod(res.source === 'gemini' ? 'ai' : 'fallback');
      setCatNote(res.notice ? `${res.confidenceNote} (${res.notice})` : res.confidenceNote);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Categorisation failed.');
    } finally {
      setCatLoading(false);
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaveMessage(null);
    setSavingEvent(true);
    try {
      await apiRequest('/api/fomo', {
        method: 'POST',
        body: {
          whatHappened,
          triggerSource,
          influencedBy,
          thoughts,
          emotion,
          intensity,
          actionAfter,
          category,
          categorisationMethod: catMethod,
        },
      });
      setWhatHappened('');
      setTriggerSource('');
      setInfluencedBy('');
      setThoughts('');
      setActionAfter('');
      setCatNote(null);
      setSaveMessage('FOMO reflection saved to your history.');
      await loadHistory(filterCategory);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      await apiRequest(`/api/fomo/${id}`, { method: 'DELETE' });
      await loadHistory(filterCategory);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#1F2330]">FOMO Detector & Reality Check</h1>
          <p className="text-sm text-[#5A6072] mt-1">
            Behavioural reflection—not a clinical diagnosis. Examine triggers calmly and separate facts from assumptions.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFF5] shrink-0">
          {[
            { id: 'reality-check', label: 'AI Reality Check' },
            { id: 'record', label: 'Record Trigger' },
            { id: 'history', label: `History (${events.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-[#1F2330] shadow-sm'
                  : 'text-[#5A6072] hover:text-[#1F2330]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: SIGNATURE AI REALITY CHECK */}
      {activeTab === 'reality-check' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleRunRealityCheck}
            className="lg:col-span-5 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-5"
          >
            <div>
              <h2 className="font-display text-xl text-[#1F2330] mb-1">Examine a comparison thought</h2>
              <p className="text-xs text-[#676D80]">
                Write the unfiltered thought bothering you right now.
              </p>
            </div>

            {rcError && (
              <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-3.5 py-2.5 text-xs text-[#8F3A28]">
                {rcError}
              </div>
            )}

            <div>
              <label htmlFor="rc-thought" className="block text-sm font-medium text-[#2F364C] mb-1.5">
                What thought is pulling at you?
              </label>
              <textarea
                id="rc-thought"
                rows={4}
                required
                value={rcThought}
                onChange={(e) => setRcThought(e.target.value)}
                placeholder="e.g., Everyone in my college is getting internships. I feel like I'm wasting my time."
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
              <div className="mt-2 space-y-1.5">
                <p className="text-xs text-[#676D80]">Try an example:</p>
                {EXAMPLE_THOUGHTS.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setRcThought(ex)}
                    className="block w-full text-left text-xs text-[#4C5B8B] hover:underline truncate"
                  >
                    “{ex}”
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rc-context" className="block text-sm font-medium text-[#2F364C] mb-1.5">
                What sparked it? (Optional)
              </label>
              <input
                id="rc-context"
                type="text"
                value={rcContext}
                onChange={(e) => setRcContext(e.target.value)}
                placeholder="e.g., Saw three LinkedIn posts after dinner"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="rc-intensity" className="text-sm font-medium text-[#2F364C]">
                  Emotional intensity
                </label>
                <span className="font-mono text-sm font-medium text-[#4C5B8B] tabular-nums">
                  {rcIntensity}/10
                </span>
              </div>
              <input
                id="rc-intensity"
                type="range"
                min={1}
                max={10}
                value={rcIntensity}
                onChange={(e) => setRcIntensity(Number(e.target.value))}
                className="w-full accent-[#4C5B8B]"
              />
            </div>

            <button
              type="submit"
              disabled={rcLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              <span>{rcLoading ? 'Examining thought…' : 'Run Reality Check'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-7">
            {!rcResult ? (
              <div className="py-12 text-center">
                <h3 className="font-display text-xl text-[#1F2330] mb-2">
                  TRIGGER → UNDERSTAND → CHALLENGE → ACT → REFLECT
                </h3>
                <p className="text-sm text-[#5A6072] max-w-md mx-auto leading-relaxed">
                  Share a comparison thought on the left to see observable facts separated from
                  assumptions, common cognitive patterns, a balanced perspective, and one grounded
                  next step.
                </p>
              </div>
            ) : rcResult.isCrisis ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[#8F3A28]">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <h3 className="font-display text-xl">Immediate support resources</h3>
                </div>
                <div className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] p-5 text-sm text-[#4B231B] whitespace-pre-line leading-relaxed">
                  {rcResult.crisisMessage}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECEAF3]">
                  <div>
                    <p className="text-xs text-[#676D80]">
                      Trigger category: <span className="font-medium text-[#1F2330]">{rcResult.comparisonTrigger}</span>
                      {' · '}
                      <span>
                        {rcResult.source === 'gemini'
                          ? 'Generated with Gemini AI'
                          : 'Offline Behavioural Reflection Fallback'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWhatHappened(rcContext || rcThought);
                      setThoughts(rcThought);
                      setIntensity(rcIntensity);
                      if (CATEGORIES.includes(rcResult.comparisonTrigger as (typeof CATEGORIES)[number])) {
                        setCategory(rcResult.comparisonTrigger as (typeof CATEGORIES)[number]);
                      }
                      setActiveTab('record');
                    }}
                    className="text-xs font-medium text-[#4C5B8B] hover:underline"
                  >
                    Save to FOMO Log
                  </button>
                </div>

                {rcResult.notice && (
                  <div className="rounded-lg border border-[#E5DEC9] bg-[#FBF8EE] px-4 py-3 text-xs text-[#6E5B24]">
                    {rcResult.notice}
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-[#4C5B8B] mb-1.5">Understanding your situation</h3>
                  <p className="text-sm text-[#1F2330] leading-relaxed">{rcResult.situationSummary}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#ECEAF3]">
                  <div>
                    <h4 className="text-xs font-semibold text-[#3D7A68] mb-2">Observable facts</h4>
                    <ul className="space-y-2 text-sm text-[#3A4052] list-disc pl-4">
                      {rcResult.observableFacts.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#9C523B] mb-2">Assumptions to test</h4>
                    <ul className="space-y-2 text-sm text-[#3A4052] list-disc pl-4">
                      {rcResult.assumptions.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#ECEAF3]">
                  <h4 className="text-xs font-semibold text-[#5A6072] mb-2">
                    Possible thinking patterns (non-clinical behavioural reflection)
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[#3A4052] list-disc pl-4">
                    {rcResult.possibleThinkingPatterns.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#ECEAF3] space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-[#4C5B8B] mb-1.5">Balanced perspective</h4>
                    <p className="text-sm text-[#1F2330] leading-relaxed">{rcResult.balancedPerspective}</p>
                  </div>
                  <div className="rounded-lg bg-[#F3F2F8] p-4">
                    <h4 className="text-xs font-semibold text-[#283152] mb-1">One realistic next action</h4>
                    <p className="text-sm text-[#1F2330] leading-relaxed">{rcResult.realisticNextAction}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#5A6072] mb-1">Reflection question</h4>
                    <p className="font-display text-base text-[#1F2330]">{rcResult.reflectionQuestion}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STRUCTURED FOMO EVENT RECORDER */}
      {activeTab === 'record' && (
        <form
          onSubmit={handleSaveEvent}
          className="rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-8 max-w-3xl space-y-5"
        >
          <div>
            <h2 className="font-display text-2xl text-[#1F2330] mb-1">Record a FOMO trigger</h2>
            <p className="text-xs text-[#676D80]">
              Documenting triggers builds self-awareness without judgment.
            </p>
          </div>

          {formError && (
            <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
              {formError}
            </div>
          )}
          {saveMessage && (
            <div className="rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-4 py-3 text-sm text-[#2A5E4E]">
              {saveMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">What happened?</label>
              <textarea
                rows={3}
                required
                value={whatHappened}
                onChange={(e) => setWhatHappened(e.target.value)}
                placeholder="Describe the situation briefly and factually…"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                What triggered the feeling?
              </label>
              <input
                type="text"
                value={triggerSource}
                onChange={(e) => setTriggerSource(e.target.value)}
                placeholder="e.g., Instagram story, LinkedIn feed, conversation"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                Who or what influenced it?
              </label>
              <input
                type="text"
                value={influencedBy}
                onChange={(e) => setInfluencedBy(e.target.value)}
                placeholder="e.g., College classmates, colleague, influencer"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                What were you thinking?
              </label>
              <textarea
                rows={2}
                required
                value={thoughts}
                onChange={(e) => setThoughts(e.target.value)}
                placeholder="What story did your mind tell you about yourself?"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">Emotion experienced</label>
              <select
                value={emotion}
                onChange={(e) => setEmotion(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              >
                {EMOTIONS.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-[#2F364C]">Intensity</label>
                <span className="font-mono text-sm text-[#4C5B8B] tabular-nums">{intensity}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full accent-[#4C5B8B] mt-2"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-[#2F364C]">Trigger category</label>
                <button
                  type="button"
                  disabled={catLoading}
                  onClick={handleAiCategorise}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C5B8B] hover:underline disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{catLoading ? 'Suggesting…' : 'AI-assisted categorisation'}</span>
                </button>
              </div>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as (typeof CATEGORIES)[number]);
                  setCatMethod('manual');
                }}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {catNote && <p className="text-xs text-[#5A6072] mt-1.5">{catNote}</p>}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                What did you do afterwards?
              </label>
              <input
                type="text"
                value={actionAfter}
                onChange={(e) => setActionAfter(e.target.value)}
                placeholder="e.g., Closed the app and took a walk, kept scrolling, wrote in journal…"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingEvent}
            className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60 transition-colors"
          >
            {savingEvent ? 'Saving reflection…' : 'Save FOMO Reflection'}
          </button>
        </form>
      )}

      {/* TAB 3: TRIGGER HISTORY & FREQUENCY ANALYSIS */}
      {activeTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-4 rounded-xl border border-[#E5E3EE] bg-white p-6">
            <h2 className="font-display text-xl text-[#1F2330] mb-1">Trigger frequency</h2>
            <p className="text-xs text-[#676D80] mb-5">Observed counts from your logged events</p>

            {frequency.length === 0 ? (
              <p className="text-sm text-[#676D80]">No trigger patterns recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {frequency.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => {
                      const next = filterCategory === item.category ? '' : item.category;
                      setFilterCategory(next);
                      loadHistory(next);
                    }}
                    className={`w-full text-left rounded-lg border px-3.5 py-2.5 transition-colors ${
                      filterCategory === item.category
                        ? 'border-[#4C5B8B] bg-[#F1F0F8]'
                        : 'border-[#ECEAF3] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#1F2330]">{item.category}</span>
                      <span className="font-mono text-xs text-[#4C5B8B] tabular-nums">
                        {item.count} · avg {item.avgIntensity}/10
                      </span>
                    </div>
                  </button>
                ))}
                {filterCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCategory('');
                      loadHistory('');
                    }}
                    className="text-xs font-medium text-[#4C5B8B] hover:underline"
                  >
                    Clear category filter
                  </button>
                )}
              </div>
            )}
          </section>

          <section className="lg:col-span-8 rounded-xl border border-[#E5E3EE] bg-white p-6">
            <h2 className="font-display text-xl text-[#1F2330] mb-4">
              {filterCategory ? `${filterCategory} reflections` : 'Recorded FOMO reflections'}
            </h2>

            {loadingHistory ? (
              <p className="text-sm text-[#676D80]">Loading history…</p>
            ) : events.length === 0 ? (
              <div className="rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] p-8 text-center">
                <p className="text-sm font-medium text-[#1F2330]">No FOMO reflections logged yet</p>
                <p className="text-xs text-[#676D80] mt-1">
                  Record a trigger or run a Reality Check to start understanding your patterns.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEAF3]">
                {events.map((ev) => (
                  <article key={ev.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#676D80] font-mono tabular-nums">
                          {ev.event_date} · {ev.category} · {ev.emotion} · Intensity {ev.intensity}/10
                        </p>
                        <p className="text-sm font-medium text-[#1F2330] mt-1.5">
                          {ev.what_happened}
                        </p>
                        <p className="text-sm text-[#555B6E] mt-1">Thought: “{ev.thoughts}”</p>
                        {ev.action_after && (
                          <p className="text-xs text-[#5A6072] mt-1.5">
                            Response afterwards: {ev.action_after}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(ev.id)}
                        aria-label="Delete reflection"
                        className="rounded-lg p-1.5 text-[#8A90A2] hover:bg-[#FDF5F3] hover:text-[#8F3A28]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
