import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

const PLATFORMS = ['Instagram', 'LinkedIn', 'TikTok', 'X / Twitter', 'YouTube', 'Reddit', 'Group Chats', 'Other'];
const MOOD_STATES = ['Calm', 'Restless', 'Curious', 'Bored', 'Anxious', 'Envious', 'Refreshed', 'Drained', 'Clear-headed'];

interface WellnessLog {
  id: string;
  log_type: 'usage' | 'break';
  platform: string;
  duration_minutes: number;
  comparison_level: number;
  break_goal_minutes: number;
  break_completed: number;
  mood_before: string;
  mood_after: string;
  notes: string;
  log_date: string;
}

interface WeeklySummary {
  totalUsageMinutes: number | null;
  completedBreaks: number | null;
  avgComparison: number | null;
}

interface PlatformStat {
  platform: string;
  totalMinutes: number;
  avgComparison: number;
}

export function DigitalWellnessPage() {
  const [logs, setLogs] = useState<WellnessLog[]>([]);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [platforms, setPlatforms] = useState<PlatformStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'usage' | 'break'>('usage');

  const [platform, setPlatform] = useState('Instagram');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [comparisonLevel, setComparisonLevel] = useState(5);
  const [breakGoalMinutes, setBreakGoalMinutes] = useState(60);
  const [breakCompleted, setBreakCompleted] = useState(true);
  const [moodBefore, setMoodBefore] = useState('Restless');
  const [moodAfter, setMoodAfter] = useState('Calm');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const data = await apiRequest<{
        logs: WellnessLog[];
        weeklySummary: WeeklySummary;
        platformBreakdown: PlatformStat[];
      }>('/api/digital-wellness');
      setLogs(data.logs);
      setSummary(data.weeklySummary);
      setPlatforms(data.platformBreakdown);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await apiRequest('/api/digital-wellness', {
        method: 'POST',
        body: {
          logType: mode,
          platform: mode === 'break' ? `${platform} break` : platform,
          durationMinutes,
          comparisonLevel: mode === 'usage' ? comparisonLevel : 1,
          breakGoalMinutes: mode === 'break' ? breakGoalMinutes : 0,
          breakCompleted: mode === 'break' ? breakCompleted : false,
          moodBefore,
          moodAfter,
          notes,
        },
      });
      setNotes('');
      setMessage(mode === 'usage' ? 'Social media session logged.' : 'Digital break recorded.');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/digital-wellness/${id}`, { method: 'DELETE' });
      await loadData();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-[#1F2330]">Digital Wellness</h1>
        <p className="text-sm text-[#5A6072] mt-1">
          Self-reported digital awareness with zero covert app tracking or invasive device permissions.
        </p>
      </div>

      {/* Weekly Metrics */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">7-day logged feed time</p>
            <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums mt-1">
              {summary.totalUsageMinutes || 0} min
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">Avg comparison during feeds</p>
            <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums mt-1">
              {summary.avgComparison !== null ? `${summary.avgComparison}/10` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
            <p className="text-xs text-[#676D80]">Completed digital breaks (7d)</p>
            <p className="font-mono text-2xl font-medium text-[#3D7A68] tabular-nums mt-1">
              {summary.completedBreaks || 0}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4"
        >
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFF5] w-full">
            <button
              type="button"
              onClick={() => setMode('usage')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'usage' ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
              }`}
            >
              Log Feed Usage
            </button>
            <button
              type="button"
              onClick={() => setMode('break')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === 'break' ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
              }`}
            >
              Log Digital Break
            </button>
          </div>

          {message && (
            <div className="rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-3.5 py-2 text-xs text-[#2A5E4E]">
              {message}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">
              {mode === 'usage' ? 'Platform' : 'Stepping away from'}
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">
                {mode === 'usage' ? 'Minutes spent' : 'Actual break (min)'}
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            {mode === 'break' ? (
              <div>
                <label className="block text-xs font-medium text-[#2F364C] mb-1">
                  Target goal (min)
                </label>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={breakGoalMinutes}
                  onChange={(e) => setBreakGoalMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#2F364C] mb-1">
                  Comparison ({comparisonLevel}/10)
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={comparisonLevel}
                  onChange={(e) => setComparisonLevel(Number(e.target.value))}
                  className="w-full accent-[#4C5B8B] mt-2.5"
                />
              </div>
            )}
          </div>

          {mode === 'break' && (
            <label className="flex items-center gap-2 text-xs text-[#2F364C] cursor-pointer">
              <input
                type="checkbox"
                checked={breakCompleted}
                onChange={(e) => setBreakCompleted(e.target.checked)}
                className="accent-[#3D7A68]"
              />
              <span>Completed my break goal</span>
            </label>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Feeling before</label>
              <select
                value={moodBefore}
                onChange={(e) => setMoodBefore(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              >
                {MOOD_STATES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Feeling after</label>
              <select
                value={moodAfter}
                onChange={(e) => setMoodAfter(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              >
                {MOOD_STATES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What triggered comparison or helped you unplug?"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
          >
            {saving ? 'Saving…' : mode === 'usage' ? 'Save Usage Log' : 'Save Digital Break'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {platforms.length > 0 && (
            <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
              <h2 className="font-display text-lg text-[#1F2330] mb-3">Weekly platform patterns</h2>
              <div className="divide-y divide-[#ECEAF3]">
                {platforms.map((p) => (
                  <div key={p.platform} className="py-2.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-[#1F2330]">{p.platform}</span>
                    <span className="font-mono text-xs text-[#5A6072] tabular-nums">
                      {p.totalMinutes} min · avg comparison {p.avgComparison}/10
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
            <h2 className="font-display text-xl text-[#1F2330] mb-4">Recent wellness logs</h2>
            {loading ? (
              <p className="text-sm text-[#676D80]">Loading…</p>
            ) : logs.length === 0 ? (
              <p className="text-sm text-[#676D80]">
                No digital wellness logs yet. Record a feed session or digital break to observe how
                your emotional state shifts before and after.
              </p>
            ) : (
              <div className="divide-y divide-[#ECEAF3]">
                {logs.map((log) => (
                  <div key={log.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-[#676D80] tabular-nums">
                        {log.log_date} · {log.log_type === 'break' ? 'Digital break' : 'Usage'} ·{' '}
                        {log.duration_minutes} min
                        {log.log_type === 'usage' ? ` · Comparison ${log.comparison_level}/10` : ''}
                      </p>
                      <p className="text-sm font-semibold text-[#1F2330] mt-0.5">{log.platform}</p>
                      <p className="text-xs text-[#4C5B8B] mt-0.5">
                        Before: {log.mood_before || '—'} → After: {log.mood_after || '—'}
                      </p>
                      {log.notes && <p className="text-xs text-[#555B6E] mt-1">{log.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(log.id)}
                      aria-label="Delete log"
                      className="p-1.5 rounded text-[#8A90A2] hover:bg-[#FDF5F3] hover:text-[#8F3A28]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
