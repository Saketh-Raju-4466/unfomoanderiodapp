import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

const MOODS = ['Grounded', 'Calm', 'Hopeful', 'Neutral', 'Restless', 'Anxious', 'Behind', 'Drained'];
const COMMON_TRIGGERS = [
  'Social media',
  'Career',
  'Friendships',
  'Finances',
  'Lifestyle',
  'Education',
  'Relationships',
];

interface CheckinRow {
  id: string;
  mood: string;
  emotional_intensity: number;
  comparison_level: number;
  positive_experiences: string;
  negative_experiences: string;
  notes: string;
  triggers: string[];
  checkin_date: string;
  created_at: string;
}

interface WeeklySummary {
  totalCheckins: number;
  avgIntensity: number | null;
  avgComparison: number | null;
}

export function CheckinsPage() {
  const [checkins, setCheckins] = useState<CheckinRow[]>([]);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [view, setView] = useState<'log' | 'calendar'>('log');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [mood, setMood] = useState('Grounded');
  const [emotionalIntensity, setEmotionalIntensity] = useState(5);
  const [comparisonLevel, setComparisonLevel] = useState(3);
  const [positiveExperiences, setPositiveExperiences] = useState('');
  const [negativeExperiences, setNegativeExperiences] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedTriggers, setSelectedTriggers] = useState<string[]>([]);
  const [checkinDate, setCheckinDate] = useState(new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCheckins = async () => {
    try {
      const data = await apiRequest<{ checkins: CheckinRow[]; weeklySummary: WeeklySummary }>(
        '/api/checkins'
      );
      setCheckins(data.checkins);
      setSummary(data.weeklySummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load check-ins.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCheckins();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setMood('Grounded');
    setEmotionalIntensity(5);
    setComparisonLevel(3);
    setPositiveExperiences('');
    setNegativeExperiences('');
    setNotes('');
    setSelectedTriggers([]);
    setCheckinDate(new Date().toISOString().slice(0, 10));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const payload = {
        mood,
        emotionalIntensity,
        comparisonLevel,
        positiveExperiences,
        negativeExperiences,
        notes,
        triggers: selectedTriggers,
        checkinDate,
      };
      if (editingId) {
        await apiRequest(`/api/checkins/${editingId}`, { method: 'PATCH', body: payload });
        setMessage('Check-in updated.');
      } else {
        await apiRequest('/api/checkins', { method: 'POST', body: payload });
        setMessage('Emotional check-in recorded.');
      }
      resetForm();
      await loadCheckins();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (c: CheckinRow) => {
    setEditingId(c.id);
    setMood(c.mood);
    setEmotionalIntensity(c.emotional_intensity);
    setComparisonLevel(c.comparison_level);
    setPositiveExperiences(c.positive_experiences || '');
    setNegativeExperiences(c.negative_experiences || '');
    setNotes(c.notes || '');
    setSelectedTriggers(c.triggers || []);
    setCheckinDate(c.checkin_date);
    setView('log');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/checkins/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      await loadCheckins();
    } catch {
      // ignore
    }
  };

  // Current month calendar cells
  const calendarDays = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const byDate = new Map<string, CheckinRow[]>();
    for (const c of checkins) {
      const list = byDate.get(c.checkin_date) || [];
      list.push(c);
      byDate.set(c.checkin_date, list);
    }
    const cells: Array<{ date: string | null; day: number | null; entries: CheckinRow[] }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ date: null, day: null, entries: [] });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ date: iso, day: d, entries: byDate.get(iso) || [] });
    }
    return {
      monthLabel: now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      cells,
    };
  }, [checkins]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#1F2330]">Emotional Check-in</h1>
          <p className="text-sm text-[#5A6072] mt-1">
            Log as many check-ins per day as you need—each entry is preserved independently.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFF5] shrink-0">
          <button
            type="button"
            onClick={() => setView('log')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              view === 'log' ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
            }`}
          >
            Check-in & History
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
              view === 'calendar' ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
            }`}
          >
            Calendar View
          </button>
        </div>
      </div>

      {/* Weekly Summary Strip */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">7-day check-ins</p>
            <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums mt-1">
              {summary.totalCheckins}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">7-day avg emotional intensity</p>
            <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums mt-1">
              {summary.avgIntensity !== null ? `${summary.avgIntensity}/10` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">7-day avg comparison feeling</p>
            <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums mt-1">
              {summary.avgComparison !== null ? `${summary.avgComparison}/10` : '—'}
            </p>
          </div>
        </div>
      )}

      {view === 'calendar' ? (
        <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
          <h2 className="font-display text-xl text-[#1F2330] mb-4">{calendarDays.monthLabel}</h2>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-[#676D80] mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {calendarDays.cells.map((cell, idx) => (
              <div
                key={idx}
                className={`min-h-[78px] rounded-lg border p-2 text-left ${
                  cell.day === null
                    ? 'border-transparent bg-transparent'
                    : cell.entries.length > 0
                      ? 'border-[#C8CCE0] bg-[#F3F2F8]'
                      : 'border-[#ECEAF3] bg-[#FAF9F6]'
                }`}
              >
                {cell.day !== null && (
                  <>
                    <p className="font-mono text-xs text-[#5A6072] tabular-nums">{cell.day}</p>
                    {cell.entries.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        <p className="text-xs font-medium text-[#1F2330] truncate">
                          {cell.entries[0].mood}
                        </p>
                        <p className="font-mono text-[10px] text-[#4C5B8B] tabular-nums">
                          {cell.entries.length} {cell.entries.length === 1 ? 'log' : 'logs'}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-[#1F2330]">
                {editingId ? 'Edit check-in' : 'How are you arriving right now?'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-[#5A6072] hover:underline"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-3.5 py-2.5 text-xs text-[#8F3A28]">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-3.5 py-2.5 text-xs text-[#2A5E4E]">
                {message}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#5A6072] mb-1.5">Mood</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                      mood === m
                        ? 'border-[#4C5B8B] bg-[#F1F0F8] text-[#1F2330]'
                        : 'border-[#E5E3EE] bg-[#FAF9F6] text-[#555B6E] hover:bg-[#F3F2F8]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#2F364C] mb-1">
                <span>Emotional intensity</span>
                <span className="font-mono text-[#4C5B8B] tabular-nums">{emotionalIntensity}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={emotionalIntensity}
                onChange={(e) => setEmotionalIntensity(Number(e.target.value))}
                className="w-full accent-[#4C5B8B]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#2F364C] mb-1">
                <span>Anxiety or comparison feeling</span>
                <span className="font-mono text-[#7C75A6] tabular-nums">{comparisonLevel}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={comparisonLevel}
                onChange={(e) => setComparisonLevel(Number(e.target.value))}
                className="w-full accent-[#7C75A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1.5">Date</label>
              <input
                type="date"
                value={checkinDate}
                onChange={(e) => setCheckinDate(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm text-[#1F2330]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1.5">
                Possible triggers (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_TRIGGERS.map((t) => {
                  const active = selectedTriggers.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setSelectedTriggers((prev) =>
                          prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
                        )
                      }
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? 'border-[#4C5B8B] bg-[#F1F0F8] text-[#1F2330]'
                          : 'border-[#E5E3EE] bg-[#FAF9F6] text-[#5A6072]'
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">
                Positive experiences today (Optional)
              </label>
              <input
                type="text"
                value={positiveExperiences}
                onChange={(e) => setPositiveExperiences(e.target.value)}
                placeholder="One grounding moment or small win"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">
                Challenging moments (Optional)
              </label>
              <input
                type="text"
                value={negativeExperiences}
                onChange={(e) => setNegativeExperiences(e.target.value)}
                placeholder="What felt draining or unsettling?"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Notes (Optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any extra context you want to remember…"
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
            >
              {submitting ? 'Saving…' : editingId ? 'Save Changes' : 'Save Check-in'}
            </button>
          </form>

          {/* History List */}
          <section className="lg:col-span-7 rounded-xl border border-[#E5E3EE] bg-white p-6">
            <h2 className="font-display text-xl text-[#1F2330] mb-4">Check-in history</h2>
            {loading ? (
              <p className="text-sm text-[#676D80]">Loading…</p>
            ) : checkins.length === 0 ? (
              <div className="rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] p-8 text-center">
                <p className="text-sm font-medium text-[#1F2330]">No check-ins recorded yet</p>
                <p className="text-xs text-[#676D80] mt-1">
                  Your daily entries will appear here and feed your weekly mood trends.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEAF3]">
                {checkins.map((c) => (
                  <article key={c.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#1F2330]">
                          {c.mood}{' '}
                          <span className="font-mono text-xs font-normal text-[#676D80] tabular-nums">
                            · {c.checkin_date} · Intensity {c.emotional_intensity}/10 · Comparison{' '}
                            {c.comparison_level}/10
                          </span>
                        </p>
                        {c.triggers.length > 0 && (
                          <p className="text-xs text-[#4C5B8B]">
                            Triggers: {c.triggers.join(' · ')}
                          </p>
                        )}
                        {c.positive_experiences && (
                          <p className="text-xs text-[#3D7A68]">Positive: {c.positive_experiences}</p>
                        )}
                        {c.negative_experiences && (
                          <p className="text-xs text-[#8F4D3A]">Challenging: {c.negative_experiences}</p>
                        )}
                        {c.notes && <p className="text-sm text-[#555B6E] pt-1">{c.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(c)}
                          aria-label="Edit check-in"
                          className="p-1.5 rounded text-[#676D80] hover:bg-[#F3F2F8] hover:text-[#1F2330]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          aria-label="Delete check-in"
                          className="p-1.5 rounded text-[#8A90A2] hover:bg-[#FDF5F3] hover:text-[#8F3A28]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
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
