import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Compass,
  Feather,
  HeartPulse,
  MessageCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';

interface DashboardData {
  todayCheckins: Array<{
    id: string;
    mood: string;
    emotional_intensity: number;
    comparison_level: number;
    created_at: string;
  }>;
  currentFomoIntensity: number | null;
  weeklyAvgFomoIntensity: number | null;
  weeklyFomoCount: number;
  mostFrequentTrigger: { category: string; count: number } | null;
  weeklyTrend: Array<{
    date: string;
    avgIntensity: number;
    avgComparison: number;
    checkins: number;
  }>;
  activeGoals: Array<{
    id: string;
    title: string;
    category: string;
    target_date: string | null;
    progress: number;
    status: string;
  }>;
  recentAchievements: Array<{
    id: string;
    title: string;
    description: string;
    achieved_date: string;
  }>;
  dailyJomo: {
    id: string;
    title: string;
    description: string;
    category: string;
    duration_minutes: number;
    todayStatus: string | null;
  } | null;
  aiUsage: { usedToday: number; dailyLimit: number; remaining: number };
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<DashboardData>('/api/dashboard')
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-72 rounded-lg bg-[#ECEAF3]" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-[#ECEAF3]" />
          ))}
        </div>
        <div className="h-64 rounded-xl bg-[#ECEAF3]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-[#E8C5BD] bg-[#FDF5F3] p-6 text-sm text-[#8F3A28]">
        {error || 'Unable to load your dashboard right now.'}
      </div>
    );
  }

  const latestCheckin = data.todayCheckins[0] || null;

  return (
    <div className="space-y-8">
      {/* Greeting & Emergency Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#5A6072]">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1F2330] mt-1">
            {getGreeting()}, {user?.displayName}.
          </h1>
          <p className="text-sm text-[#5A6072] mt-1">
            Your life. Your pace. Your journey. Everything shown here comes directly from your own records.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/companion"
            className="inline-flex items-center gap-2 rounded-lg border border-[#DCD9E8] bg-white px-4 py-2.5 text-sm font-medium text-[#2F364C] hover:bg-[#F3F2F8] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4 text-[#4C5B8B]" />
            <span>AI Companion</span>
          </Link>
          <Link
            to="/emergency"
            className="inline-flex items-center gap-2 rounded-lg bg-[#B5543E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E4532] transition-colors whitespace-nowrap"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Emergency Reset</span>
          </Link>
        </div>
      </div>

      {/* 4-Column Real Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
          <p className="text-xs font-medium text-[#676D80] mb-2">Today’s emotional check-in</p>
          {latestCheckin ? (
            <>
              <p className="font-display text-2xl text-[#1F2330]">{latestCheckin.mood}</p>
              <p className="text-xs text-[#5A6072] mt-1.5 font-mono tabular-nums">
                Intensity {latestCheckin.emotional_intensity}/10 · {data.todayCheckins.length}{' '}
                {data.todayCheckins.length === 1 ? 'entry' : 'entries'} today
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-xl text-[#4E5466]">Not logged yet</p>
              <Link
                to="/checkins"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4C5B8B] hover:underline mt-2"
              >
                Log today’s check-in <ArrowRight className="h-3 w-3" />
              </Link>
            </>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
          <p className="text-xs font-medium text-[#676D80] mb-2">Current FOMO intensity</p>
          {data.currentFomoIntensity !== null ? (
            <>
              <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums">
                {data.currentFomoIntensity}/10
              </p>
              <p className="text-xs text-[#5A6072] mt-1.5 font-mono tabular-nums">
                7-day avg {data.weeklyAvgFomoIntensity ?? '—'} · {data.weeklyFomoCount} logged
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-xl text-[#4E5466]">No events yet</p>
              <Link
                to="/detector"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4C5B8B] hover:underline mt-2"
              >
                Record a trigger <ArrowRight className="h-3 w-3" />
              </Link>
            </>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
          <p className="text-xs font-medium text-[#676D80] mb-2">Most frequent trigger</p>
          {data.mostFrequentTrigger ? (
            <>
              <p className="font-display text-2xl text-[#1F2330]">
                {data.mostFrequentTrigger.category}
              </p>
              <p className="text-xs text-[#5A6072] mt-1.5 font-mono tabular-nums">
                Recorded {data.mostFrequentTrigger.count}{' '}
                {data.mostFrequentTrigger.count === 1 ? 'time' : 'times'}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-xl text-[#4E5466]">Still learning</p>
              <p className="text-xs text-[#676D80] mt-2">
                Patterns appear after you log FOMO events
              </p>
            </>
          )}
        </div>

        <div className="rounded-xl border border-[#E5E3EE] bg-white p-5">
          <p className="text-xs font-medium text-[#676D80] mb-2">Active personal goals</p>
          <p className="font-mono text-2xl font-medium text-[#1F2330] tabular-nums">
            {data.activeGoals.length}
          </p>
          <Link
            to="/journey"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4C5B8B] hover:underline mt-2"
          >
            {data.activeGoals.length > 0 ? 'Review your journey' : 'Set your first goal'}{' '}
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Main Content Split: Weekly Trend + Daily JOMO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[#E5E3EE] bg-white p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-xl text-[#1F2330]">Weekly emotional trends</h2>
              <p className="text-xs text-[#676D80] mt-0.5">
                Emotional intensity & comparison level from the past 7 days
              </p>
            </div>
            <Link to="/analytics" className="text-xs font-medium text-[#4C5B8B] hover:underline">
              Full analytics
            </Link>
          </div>

          {data.weeklyTrend.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.weeklyTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#676D80' }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#676D80' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E5E3EE',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgIntensity"
                    name="Emotional intensity"
                    stroke="#4C5B8B"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgComparison"
                    name="Comparison level"
                    stroke="#7C75A6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-56 flex flex-col items-center justify-center text-center rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] px-6">
              <HeartPulse className="h-6 w-6 text-[#7C75A6] mb-2" />
              <p className="text-sm font-medium text-[#1F2330]">No weekly check-in data yet</p>
              <p className="text-xs text-[#676D80] mt-1 max-w-sm">
                Log your first emotional check-in to start seeing how your mood and comparison
                intensity shift across the week.
              </p>
              <Link
                to="/checkins"
                className="mt-4 rounded-lg bg-[#4C5B8B] px-4 py-2 text-xs font-medium text-white hover:bg-[#3C4973]"
              >
                Log First Check-in
              </Link>
            </div>
          )}
        </section>

        {/* Daily JOMO Challenge */}
        <section className="lg:col-span-5 rounded-xl border border-[#E5E3EE] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-[#3D7A68]">Daily JOMO invitation</p>
              {data.dailyJomo && (
                <span className="font-mono text-xs text-[#676D80] tabular-nums">
                  {data.dailyJomo.duration_minutes} min · {data.dailyJomo.category}
                </span>
              )}
            </div>

            {data.dailyJomo ? (
              <>
                <h2 className="font-display text-2xl text-[#1F2330] mb-3">
                  {data.dailyJomo.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#555B6E]">
                  {data.dailyJomo.description}
                </p>
                {data.dailyJomo.todayStatus && (
                  <p className="mt-4 text-xs font-medium text-[#3D7A68]">
                    Today’s status: {data.dailyJomo.todayStatus}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#5A6072]">Explore offline activities in JOMO Mode.</p>
            )}
          </div>

          <div className="pt-6 mt-6 border-t border-[#ECEAF3] flex items-center justify-between">
            <Link
              to="/jomo"
              className="inline-flex items-center gap-2 rounded-lg bg-[#3D7A68] px-4 py-2 text-xs font-medium text-white hover:bg-[#326556] transition-colors"
            >
              <Feather className="h-3.5 w-3.5" />
              <span>Open JOMO Mode</span>
            </Link>
            <Link
              to="/detector"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4C5B8B] hover:underline"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Run Reality Check</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Split: Active Personal Goals & Recent Personal Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl text-[#1F2330]">Active personal goals</h2>
            <Link to="/journey" className="text-xs font-medium text-[#4C5B8B] hover:underline">
              Manage goals
            </Link>
          </div>

          {data.activeGoals.length > 0 ? (
            <div className="divide-y divide-[#ECEAF3]">
              {data.activeGoals.map((goal) => (
                <div key={goal.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <p className="text-sm font-medium text-[#1F2330] truncate">{goal.title}</p>
                    <span className="font-mono text-xs text-[#4C5B8B] tabular-nums shrink-0">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#ECEAF3] overflow-hidden">
                    <div
                      className="h-full bg-[#4C5B8B] rounded-full"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#676D80] mt-1.5">
                    {goal.category}
                    {goal.target_date ? ` · Target ${goal.target_date}` : ''}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] p-6 text-center">
              <Compass className="h-5 w-5 text-[#7C75A6] mx-auto mb-2" />
              <p className="text-sm font-medium text-[#1F2330]">No active goals yet</p>
              <p className="text-xs text-[#676D80] mt-1">
                Define a personal milestone to measure yourself strictly against your own past self.
              </p>
              <Link
                to="/journey"
                className="inline-block mt-3 text-xs font-medium text-[#4C5B8B] hover:underline"
              >
                Create your first goal
              </Link>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E5E3EE] bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl text-[#1F2330]">Recent personal achievements</h2>
            <Link to="/journey" className="text-xs font-medium text-[#4C5B8B] hover:underline">
              Record win
            </Link>
          </div>

          {data.recentAchievements.length > 0 ? (
            <div className="divide-y divide-[#ECEAF3]">
              {data.recentAchievements.map((ach) => (
                <div key={ach.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-[#1F2330]">{ach.title}</p>
                    <span className="font-mono text-xs text-[#676D80] tabular-nums shrink-0">
                      {ach.achieved_date}
                    </span>
                  </div>
                  {ach.description && (
                    <p className="text-xs text-[#5A6072] mt-1 leading-relaxed">{ach.description}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-[#FAF9F6] border border-dashed border-[#DCD9E8] p-6 text-center">
              <p className="text-sm font-medium text-[#1F2330]">No achievements logged yet</p>
              <p className="text-xs text-[#676D80] mt-1">
                We never fabricate achievements. Log even small wins—finished chapters, hard
                conversations, or boundaries kept—to anchor your perspective.
              </p>
              <Link
                to="/journey"
                className="inline-block mt-3 text-xs font-medium text-[#4C5B8B] hover:underline"
              >
                Log a personal achievement
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
