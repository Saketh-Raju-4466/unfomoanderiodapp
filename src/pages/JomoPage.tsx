import React, { useEffect, useMemo, useState } from 'react';
import { Check, Play, SkipForward } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

interface JomoChallenge {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  cadence: 'daily' | 'weekly';
  duration_minutes: number;
  prompt_question: string;
}

interface JomoCompletion {
  id: string;
  challenge_id: string;
  challenge_title: string;
  challenge_category: string;
  cadence: string;
  status: 'started' | 'completed' | 'skipped';
  reflection_note: string;
  feeling_after: string;
  completed_at: string | null;
  created_at: string;
}

export function JomoPage() {
  const [challenges, setChallenges] = useState<JomoChallenge[]>([]);
  const [completions, setCompletions] = useState<JomoCompletion[]>([]);
  const [cadenceFilter, setCadenceFilter] = useState<'all' | 'daily' | 'weekly'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [activeChallenge, setActiveChallenge] = useState<JomoChallenge | null>(null);
  const [reflectionNote, setReflectionNote] = useState('');
  const [feelingAfter, setFeelingAfter] = useState('Rested');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);

  const loadJomo = async () => {
    try {
      const data = await apiRequest<{ challenges: JomoChallenge[]; completions: JomoCompletion[] }>(
        '/api/jomo'
      );
      setChallenges(data.challenges);
      setCompletions(data.completions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJomo();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(challenges.map((c) => c.category));
    return ['All', ...Array.from(set)];
  }, [challenges]);

  const filtered = useMemo(() => {
    return challenges.filter((c) => {
      if (cadenceFilter !== 'all' && c.cadence !== cadenceFilter) return false;
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      return true;
    });
  }, [challenges, cadenceFilter, categoryFilter]);

  const completedHistory = useMemo(
    () => completions.filter((c) => c.status === 'completed'),
    [completions]
  );

  const recordAction = async (
    challenge: JomoChallenge,
    status: 'started' | 'completed' | 'skipped',
    note = '',
    feeling = ''
  ) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiRequest('/api/jomo/action', {
        method: 'POST',
        body: {
          challengeId: challenge.id,
          status,
          reflectionNote: note,
          feelingAfter: feeling,
        },
      });
      if (status === 'started') {
        setActiveChallenge(challenge);
        setReflectionNote('');
        setFeedback(`Started “${challenge.title}”. Take your time—complete it whenever you’re ready.`);
      } else if (status === 'completed') {
        setActiveChallenge(null);
        setReflectionNote('');
        setFeedback(`Completed “${challenge.title}” and saved your reflection.`);
      } else {
        setActiveChallenge(null);
        setFeedback(`Skipped “${challenge.title}” with zero pressure. Choose what fits your day.`);
      }
      await loadJomo();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial JOMO Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-xl border border-[#E5E3EE] bg-white p-7 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#3D7A68] mb-2">Joy Of Missing Out</p>
            <h1 className="font-display text-3xl text-[#1F2330] mb-3">
              Opt out deliberately and enjoy where you already are.
            </h1>
            <p className="text-sm text-[#555B6E] leading-relaxed">
              Every activity below is an invitation, never an obligation. There are no streaks to
              lose and no guilt-based reminders if you skip a day.
            </p>
          </div>
          <p className="mt-5 font-mono text-xs text-[#676D80] tabular-nums">
            {completedHistory.length} completed JOMO experience{completedHistory.length === 1 ? '' : 's'} logged
          </p>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E5E3EE] bg-[#EFEFF5] min-h-[200px]">
          {!imgError ? (
            <img
              src="/src/assets/images/jomo_quiet_retreat_1796203890401.jpg"
              alt="Sunlit reading alcove overlooking misty hills"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="h-full flex items-center justify-center p-6 text-center">
              <p className="font-display text-xl text-[#2F364C]">Quiet presence over constant updates</p>
            </div>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-4 py-3 text-sm text-[#2A5E4E]">
          {feedback}
        </div>
      )}

      {/* Active Challenge Reflection Drawer */}
      {activeChallenge && (
        <section className="rounded-xl border border-[#3D7A68]/40 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#3D7A68]">In progress · {activeChallenge.category}</p>
              <h2 className="font-display text-2xl text-[#1F2330] mt-0.5">{activeChallenge.title}</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveChallenge(null)}
              className="text-xs text-[#5A6072] hover:underline"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-[#555B6E]">{activeChallenge.description}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">
                {activeChallenge.prompt_question}
              </label>
              <textarea
                rows={3}
                value={reflectionNote}
                onChange={(e) => setReflectionNote(e.target.value)}
                placeholder="Write a brief reflection on how this felt…"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#2F364C] mb-1">
                  How do you feel afterwards?
                </label>
                <select
                  value={feelingAfter}
                  onChange={(e) => setFeelingAfter(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
                >
                  {['Rested', 'Grounded', 'Relieved', 'Present', 'Clear-headed', 'Neutral'].map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => recordAction(activeChallenge, 'completed', reflectionNote, feelingAfter)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3D7A68] px-4 py-2 text-sm font-medium text-white hover:bg-[#326556]"
                >
                  <Check className="h-4 w-4" />
                  <span>Complete & Save</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => recordAction(activeChallenge, 'skipped')}
                  className="rounded-lg border border-[#DCD9E8] px-3.5 py-2 text-sm text-[#5A6072] hover:bg-[#F3F2F8]"
                >
                  Skip gently
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFF5]">
          {(['all', 'daily', 'weekly'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCadenceFilter(c)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                cadenceFilter === c ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
              }`}
            >
              {c === 'all' ? 'All cadences' : `${c} challenges`}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter JOMO category"
          className="rounded-lg border border-[#DCD9E8] bg-white px-3.5 py-2 text-xs text-[#2F364C]"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Challenge Cards */}
      {loading ? (
        <p className="text-sm text-[#676D80]">Loading JOMO catalog…</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="rounded-xl border border-[#E5E3EE] bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-xs text-[#676D80] tabular-nums">
                  {c.cadence} · {c.category} · {c.duration_minutes} min
                </p>
                <h3 className="font-display text-xl text-[#1F2330] mt-2 mb-2">{c.title}</h3>
                <p className="text-sm text-[#555B6E] leading-relaxed">{c.description}</p>
              </div>
              <div className="pt-5 mt-5 border-t border-[#ECEAF3] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => recordAction(c, 'started')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3D7A68] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#326556] transition-colors"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => recordAction(c, 'skipped')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#676D80] hover:text-[#1F2330]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>Skip</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Completed JOMO History */}
      <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
        <h2 className="font-display text-xl text-[#1F2330] mb-4">Completed JOMO reflections</h2>
        {completedHistory.length === 0 ? (
          <p className="text-sm text-[#676D80]">
            Your completed offline experiences will appear here once you finish your first challenge.
          </p>
        ) : (
          <div className="divide-y divide-[#ECEAF3]">
            {completedHistory.map((item) => (
              <div key={item.id} className="py-3.5 first:pt-0 last:pb-0">
                <p className="font-mono text-xs text-[#676D80] tabular-nums">
                  {(item.completed_at || item.created_at).slice(0, 10)} · {item.challenge_category}
                  {item.feeling_after ? ` · Felt ${item.feeling_after}` : ''}
                </p>
                <p className="text-sm font-semibold text-[#1F2330] mt-0.5">{item.challenge_title}</p>
                {item.reflection_note && (
                  <p className="text-sm text-[#555B6E] mt-1">{item.reflection_note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
