import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

interface MilestoneRow {
  id: string;
  goal_id: string;
  title: string;
  is_completed: boolean;
}

interface GoalRow {
  id: string;
  title: string;
  description: string;
  category: string;
  target_date: string | null;
  progress: number;
  status: 'active' | 'completed' | 'paused';
  milestones: MilestoneRow[];
}

interface AchievementRow {
  id: string;
  title: string;
  description: string;
  achieved_date: string;
}

export function JourneyPage() {
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [achievements, setAchievements] = useState<AchievementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New goal form
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalCategory, setGoalCategory] = useState('Career');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Milestone draft per goal
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string, string>>({});

  // New achievement form
  const [achTitle, setAchTitle] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achDate, setAchDate] = useState(new Date().toISOString().slice(0, 10));
  const [savingAch, setSavingAch] = useState(false);

  const loadJourney = async () => {
    try {
      const data = await apiRequest<{ goals: GoalRow[]; achievements: AchievementRow[] }>(
        '/api/journey'
      );
      setGoals(data.goals);
      setAchievements(data.achievements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load journey.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJourney();
  }, []);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoal(true);
    setError(null);
    try {
      await apiRequest('/api/journey/goals', {
        method: 'POST',
        body: {
          title: goalTitle,
          description: goalDesc,
          category: goalCategory,
          targetDate: goalTargetDate || null,
        },
      });
      setGoalTitle('');
      setGoalDesc('');
      setGoalTargetDate('');
      await loadJourney();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleUpdateProgress = async (goalId: string, progress: number) => {
    try {
      await apiRequest(`/api/journey/goals/${goalId}`, {
        method: 'PATCH',
        body: { progress, status: progress === 100 ? 'completed' : 'active' },
      });
      await loadJourney();
    } catch {
      // ignore
    }
  };

  const handleMarkCompleted = async (goal: GoalRow) => {
    try {
      const nextStatus = goal.status === 'completed' ? 'active' : 'completed';
      await apiRequest(`/api/journey/goals/${goal.id}`, {
        method: 'PATCH',
        body: { status: nextStatus, progress: nextStatus === 'completed' ? 100 : goal.progress },
      });
      await loadJourney();
    } catch {
      // ignore
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await apiRequest(`/api/journey/goals/${goalId}`, { method: 'DELETE' });
      await loadJourney();
    } catch {
      // ignore
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    const title = (milestoneDrafts[goalId] || '').trim();
    if (title.length < 2) return;
    try {
      await apiRequest(`/api/journey/goals/${goalId}/milestones`, {
        method: 'POST',
        body: { title },
      });
      setMilestoneDrafts((prev) => ({ ...prev, [goalId]: '' }));
      await loadJourney();
    } catch {
      // ignore
    }
  };

  const handleToggleMilestone = async (m: MilestoneRow) => {
    try {
      await apiRequest(`/api/journey/milestones/${m.id}`, {
        method: 'PATCH',
        body: { isCompleted: !m.is_completed },
      });
      await loadJourney();
    } catch {
      // ignore
    }
  };

  const handleCreateAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAch(true);
    setError(null);
    try {
      await apiRequest('/api/journey/achievements', {
        method: 'POST',
        body: { title: achTitle, description: achDesc, achievedDate: achDate },
      });
      setAchTitle('');
      setAchDesc('');
      await loadJourney();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save achievement.');
    } finally {
      setSavingAch(false);
    }
  };

  const handleDeleteAchievement = async (id: string) => {
    try {
      await apiRequest(`/api/journey/achievements/${id}`, { method: 'DELETE' });
      await loadJourney();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-[#1F2330]">My Journey</h1>
        <p className="text-sm text-[#5A6072] mt-1">
          Compare your progress strictly with your own past self—never with public leaderboards or other people’s timelines.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
          {error}
        </div>
      )}

      {/* Goals Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateGoal}
          className="lg:col-span-4 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-xl text-[#1F2330]">Add a personal goal</h2>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Goal title</label>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g., Complete portfolio case study"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Category</label>
              <select
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              >
                {['Career', 'Learning', 'Wellbeing', 'Financial', 'Creative', 'Personal'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Target date</label>
              <input
                type="date"
                value={goalTargetDate}
                onChange={(e) => setGoalTargetDate(e.target.value)}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">
              Why this matters to you (Optional)
            </label>
            <textarea
              rows={2}
              value={goalDesc}
              onChange={(e) => setGoalDesc(e.target.value)}
              placeholder="What makes this meaningful independent of others?"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingGoal}
            className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
          >
            {savingGoal ? 'Creating…' : 'Create Goal'}
          </button>
        </form>

        <section className="lg:col-span-8 space-y-4">
          {loading ? (
            <p className="text-sm text-[#676D80]">Loading goals…</p>
          ) : goals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DCD9E8] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#1F2330]">No personal goals yet</p>
              <p className="text-xs text-[#676D80] mt-1">
                Define one goal that belongs entirely to your own priorities.
              </p>
            </div>
          ) : (
            goals.map((goal) => (
              <article key={goal.id} className="rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#676D80] tabular-nums">
                      {goal.category} · {goal.status}
                      {goal.target_date ? ` · Target ${goal.target_date}` : ''}
                    </p>
                    <h3 className="font-display text-xl text-[#1F2330] mt-1">{goal.title}</h3>
                    {goal.description && (
                      <p className="text-sm text-[#555B6E] mt-1">{goal.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMarkCompleted(goal)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        goal.status === 'completed'
                          ? 'border-[#CBE2D9] bg-[#F2F9F6] text-[#2A5E4E]'
                          : 'border-[#DCD9E8] bg-[#FAF9F6] text-[#2F364C] hover:bg-[#F3F2F8]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{goal.status === 'completed' ? 'Completed' : 'Mark complete'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      aria-label="Delete goal"
                      className="p-1.5 rounded text-[#8A90A2] hover:bg-[#FDF5F3] hover:text-[#8F3A28]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-[#5A6072]">Self-measured progress</span>
                    <span className="font-mono font-medium text-[#4C5B8B] tabular-nums">
                      {goal.progress}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={goal.progress}
                    onChange={(e) => handleUpdateProgress(goal.id, Number(e.target.value))}
                    className="w-full accent-[#4C5B8B]"
                  />
                </div>

                {/* Milestones */}
                <div className="pt-3 border-t border-[#ECEAF3] space-y-2.5">
                  <p className="text-xs font-medium text-[#5A6072]">Milestones</p>
                  {goal.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleMilestone(m)}
                      className="flex items-center gap-2.5 w-full text-left text-sm text-[#2F364C] hover:text-[#1F2330]"
                    >
                      {m.is_completed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#3D7A68] shrink-0" />
                      ) : (
                        <Circle className="h-4 w-4 text-[#B5B9C9] shrink-0" />
                      )}
                      <span className={m.is_completed ? 'line-through text-[#8A90A2]' : ''}>
                        {m.title}
                      </span>
                    </button>
                  ))}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={milestoneDrafts[goal.id] || ''}
                      onChange={(e) =>
                        setMilestoneDrafts((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMilestone(goal.id);
                        }
                      }}
                      placeholder="Add a manageable step…"
                      className="flex-1 rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddMilestone(goal.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCD9E8] bg-white px-3 py-1.5 text-xs font-medium text-[#2F364C] hover:bg-[#F3F2F8]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      {/* Achievements Section */}
      <div className="pt-6 border-t border-[#E5E3EE] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateAchievement}
          className="lg:col-span-4 rounded-xl border border-[#E5E3EE] bg-white p-6 space-y-4"
        >
          <h2 className="font-display text-xl text-[#1F2330]">Record a personal win</h2>
          <p className="text-xs text-[#676D80]">
            Anchor your memory in real steps you have already taken.
          </p>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Achievement</label>
            <input
              type="text"
              required
              value={achTitle}
              onChange={(e) => setAchTitle(e.target.value)}
              placeholder="e.g., Shipped first project without comparing"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Date</label>
            <input
              type="date"
              value={achDate}
              onChange={(e) => setAchDate(e.target.value)}
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Details (Optional)</label>
            <textarea
              rows={2}
              value={achDesc}
              onChange={(e) => setAchDesc(e.target.value)}
              placeholder="What effort or courage went into this?"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingAch}
            className="w-full rounded-lg bg-[#3D7A68] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#326556] disabled:opacity-60"
          >
            {savingAch ? 'Saving…' : 'Log Achievement'}
          </button>
        </form>

        <section className="lg:col-span-8 rounded-xl border border-[#E5E3EE] bg-white p-6">
          <h2 className="font-display text-xl text-[#1F2330] mb-4">Your achievements timeline</h2>
          {achievements.length === 0 ? (
            <p className="text-sm text-[#676D80]">
              No achievements logged yet. Record your first personal milestone on the left.
            </p>
          ) : (
            <div className="divide-y divide-[#ECEAF3]">
              {achievements.map((a) => (
                <div key={a.id} className="py-4 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#3D7A68] tabular-nums">{a.achieved_date}</p>
                    <p className="text-sm font-semibold text-[#1F2330] mt-0.5">{a.title}</p>
                    {a.description && (
                      <p className="text-xs text-[#5A6072] mt-1 leading-relaxed">{a.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAchievement(a.id)}
                    aria-label="Delete achievement"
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
  );
}
