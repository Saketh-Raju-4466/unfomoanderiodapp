import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../services/api.ts';

interface AnalyticsPayload {
  range: { from: string; to: string };
  moodTrends: Array<{ date: string; emotionalIntensity: number; comparisonLevel: number; count: number }>;
  fomoIntensityTrends: Array<{ date: string; avgIntensity: number; events: number }>;
  triggerDistribution: Array<{ category: string; count: number; avgIntensity: number }>;
  checkinFrequency: Array<{ week: string; checkins: number }>;
  interventionStats: Array<{ date: string; completed: number; avgBefore: number; avgAfter: number }>;
  jomoParticipation: Array<{ category: string; completed: number; skipped: number }>;
  goalProgress: Array<{ id: string; title: string; category: string; progress: number; status: string }>;
}

interface WeeklyInsightReport {
  id: string;
  periodStart: string;
  periodEnd: string;
  observedPatterns: {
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
  };
  interpretation: {
    summary: string;
    positiveDevelopments: string[];
    areasForAttention: string[];
    nextWeekSuggestions: string[];
    source: string;
    notice: string | null;
  };
  source: string;
  createdAt: string;
}

function ChartCard({
  title,
  subtitle,
  empty,
  emptyText,
  children,
}: {
  title: string;
  subtitle: string;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
      <h3 className="font-display text-lg text-[#1F2330]">{title}</h3>
      <p className="text-xs text-[#676D80] mt-0.5 mb-4">{subtitle}</p>
      {empty ? (
        <div className="h-52 rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] flex items-center justify-center px-6 text-center text-xs text-[#676D80]">
          {emptyText}
        </div>
      ) : (
        <div className="h-56 w-full">{children}</div>
      )}
    </section>
  );
}

export function AnalyticsPage() {
  const [rangeMode, setRangeMode] = useState<'7d' | '30d' | 'custom'>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [insights, setInsights] = useState<WeeklyInsightReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = async (mode = rangeMode, from = customFrom, to = customTo) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (mode === 'custom' && from && to) {
      params.set('from', from);
      params.set('to', to);
    } else {
      params.set('range', mode === '7d' ? '7d' : '30d');
    }
    try {
      const [aData, iData] = await Promise.all([
        apiRequest<AnalyticsPayload>(`/api/analytics?${params.toString()}`),
        apiRequest<{ insights: WeeklyInsightReport[] }>('/api/insights'),
      ]);
      setAnalytics(aData);
      setInsights(iData.insights);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics('30d');
  }, []);

  const handleGenerateReport = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiRequest<{ insight: WeeklyInsightReport }>('/api/insights/generate', {
        method: 'POST',
      });
      setInsights((prev) => [res.insight, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate weekly report.');
    } finally {
      setGenerating(false);
    }
  };

  const latestReport = insights[0] || null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-[#1F2330]">Weekly Insights & Analytics</h1>
          <p className="text-sm text-[#5A6072] mt-1">
            Every chart below is computed strictly from your database records. Observed patterns are
            always separated from AI interpretations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EFEFF5]">
            {[
              { id: '7d', label: 'Weekly (7d)' },
              { id: '30d', label: 'Monthly (30d)' },
              { id: 'custom', label: 'Custom' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const next = opt.id as '7d' | '30d' | 'custom';
                  setRangeMode(next);
                  if (next !== 'custom') loadAnalytics(next);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  rangeMode === opt.id ? 'bg-white text-[#1F2330] shadow-sm' : 'text-[#5A6072]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {rangeMode === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="Start date"
                className="rounded-lg border border-[#DCD9E8] bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="End date"
                className="rounded-lg border border-[#DCD9E8] bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => loadAnalytics('custom', customFrom, customTo)}
                className="rounded-lg bg-[#4C5B8B] px-3 py-1.5 text-xs font-medium text-white"
              >
                Apply
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
          {error}
        </div>
      )}

      {/* On-Demand Weekly Analysis Report */}
      <section className="rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl text-[#1F2330]">Weekly Behavioural Analysis</h2>
            <p className="text-xs text-[#676D80] mt-0.5">
              Generated on demand from your past 7 days of permitted records (never includes private
              journal prose).
            </p>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateReport}
            className="inline-flex items-center gap-2 rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#3C4973] disabled:opacity-60 shrink-0 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{generating ? 'Analysing past 7 days…' : 'Generate Weekly Report'}</span>
          </button>
        </div>

        {latestReport ? (
          <div className="space-y-6 pt-4 border-t border-[#ECEAF3]">
            {/* Observed Patterns Block */}
            <div>
              <p className="font-mono text-xs text-[#4C5B8B] tabular-nums mb-3">
                Observed patterns from your database · {latestReport.periodStart} to{' '}
                {latestReport.periodEnd}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg bg-[#FAF9F6] border border-[#ECEAF3] p-3.5">
                  <p className="text-[11px] text-[#676D80]">Check-ins</p>
                  <p className="font-mono text-lg font-medium text-[#1F2330] tabular-nums">
                    {latestReport.observedPatterns.checkinCount}
                  </p>
                </div>
                <div className="rounded-lg bg-[#FAF9F6] border border-[#ECEAF3] p-3.5">
                  <p className="text-[11px] text-[#676D80]">FOMO events</p>
                  <p className="font-mono text-lg font-medium text-[#1F2330] tabular-nums">
                    {latestReport.observedPatterns.fomoEventCount}
                    {latestReport.observedPatterns.avgFomoIntensity !== null
                      ? ` (${latestReport.observedPatterns.avgFomoIntensity}/10)`
                      : ''}
                  </p>
                </div>
                <div className="rounded-lg bg-[#FAF9F6] border border-[#ECEAF3] p-3.5">
                  <p className="text-[11px] text-[#676D80]">Resets completed</p>
                  <p className="font-mono text-lg font-medium text-[#1F2330] tabular-nums">
                    {latestReport.observedPatterns.interventionsCompleted}
                  </p>
                </div>
                <div className="rounded-lg bg-[#FAF9F6] border border-[#ECEAF3] p-3.5">
                  <p className="text-[11px] text-[#676D80]">JOMO completed</p>
                  <p className="font-mono text-lg font-medium text-[#1F2330] tabular-nums">
                    {latestReport.observedPatterns.jomoCompletedCount}
                  </p>
                </div>
              </div>
            </div>

            {/* AI vs Structured Interpretation Block */}
            <div className="pt-4 border-t border-[#ECEAF3] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#283152]">
                  {latestReport.source === 'gemini'
                    ? 'AI-generated interpretation (correlations are observational, not causal)'
                    : 'Deterministic structured interpretation (computed directly from records)'}
                </p>
              </div>
              {latestReport.interpretation.notice && (
                <p className="text-xs text-[#6E5B24] bg-[#FBF8EE] border border-[#E5DEC9] rounded-lg px-3.5 py-2">
                  {latestReport.interpretation.notice}
                </p>
              )}
              <p className="text-sm text-[#1F2330] leading-relaxed">
                {latestReport.interpretation.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
                <div>
                  <h4 className="text-xs font-semibold text-[#3D7A68] mb-2">Positive developments</h4>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#3A4052] leading-relaxed">
                    {latestReport.interpretation.positiveDevelopments.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#9C523B] mb-2">Areas for attention</h4>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#3A4052] leading-relaxed">
                    {latestReport.interpretation.areasForAttention.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-[#4C5B8B] mb-2">Suggestions for next week</h4>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#3A4052] leading-relaxed">
                    {latestReport.interpretation.nextWeekSuggestions.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#676D80] pt-2">
            Click “Generate Weekly Report” to create your first structured summary from your actual
            check-ins, FOMO logs, interventions, JOMO activities, and personal goals.
          </p>
        )}
      </section>

      {/* 7 Functional Recharts Visualizations */}
      {loading || !analytics ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-[#ECEAF3]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Mood Trends */}
          <ChartCard
            title="1. Mood & comparison trends"
            subtitle={`Check-in intensity from ${analytics.range.from} to ${analytics.range.to}`}
            empty={analytics.moodTrends.length === 0}
            emptyText="Log emotional check-ins to chart your emotional intensity and comparison trends."
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.moodTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#676D80' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="emotionalIntensity" name="Emotional intensity" stroke="#4C5B8B" strokeWidth={2} />
                <Line type="monotone" dataKey="comparisonLevel" name="Comparison feeling" stroke="#7C75A6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 2. FOMO Intensity Trends */}
          <ChartCard
            title="2. FOMO intensity trends"
            subtitle="Average self-reported intensity of logged FOMO triggers"
            empty={analytics.fomoIntensityTrends.length === 0}
            emptyText="Record FOMO events in the Detector to track how trigger intensity evolves."
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.fomoIntensityTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#676D80' }} />
                <Tooltip />
                <Line type="monotone" dataKey="avgIntensity" name="Avg FOMO intensity" stroke="#B5543E" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 3. Trigger Distribution */}
          <ChartCard
            title="3. Trigger distribution"
            subtitle="Most frequently logged FOMO trigger categories"
            empty={analytics.triggerDistribution.length === 0}
            emptyText="Categorise FOMO reflections to see which life areas trigger comparison most."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.triggerDistribution} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis type="category" dataKey="category" width={110} tick={{ fontSize: 11, fill: '#3A4052' }} />
                <Tooltip />
                <Bar dataKey="count" name="Events" fill="#4C5B8B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 4. Weekly Check-in Frequency */}
          <ChartCard
            title="4. Weekly check-in frequency"
            subtitle="Number of emotional check-ins logged per calendar week"
            empty={analytics.checkinFrequency.length === 0}
            emptyText="Your weekly check-in cadence will appear here once you log entries."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.checkinFrequency}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#676D80' }} />
                <Tooltip />
                <Bar dataKey="checkins" name="Check-ins" fill="#7C75A6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 5. Intervention Completion & Relief */}
          <ChartCard
            title="5. Emergency reset intensity shift"
            subtitle="Before vs. after emotional intensity across stored grounding sessions"
            empty={analytics.interventionStats.length === 0}
            emptyText="Complete and save a 3-minute Emergency Reset to track pre/post intensity shifts."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.interventionStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#676D80' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="avgBefore" name="Before reset" fill="#B5543E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgAfter" name="After reset" fill="#3D7A68" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 6. JOMO Participation */}
          <ChartCard
            title="6. JOMO participation"
            subtitle="Completed and skipped offline challenges by category"
            empty={analytics.jomoParticipation.length === 0}
            emptyText="Start or complete a JOMO challenge to see your offline activity mix."
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.jomoParticipation}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#676D80' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#676D80' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed" name="Completed" fill="#3D7A68" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skipped" name="Skipped" fill="#CFCBD9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 7. Personal Goal Progress */}
          <div className="lg:col-span-2">
            <ChartCard
              title="7. Personal goal progress"
              subtitle="Self-measured progress (%) across your personal goals"
              empty={analytics.goalProgress.length === 0}
              emptyText="Add personal goals in My Journey to visualize your progress against your own milestones."
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.goalProgress} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#676D80' }} />
                  <YAxis type="category" dataKey="title" width={160} tick={{ fontSize: 11, fill: '#3A4052' }} />
                  <Tooltip />
                  <Bar dataKey="progress" name="Progress (%)" fill="#4C5B8B" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
