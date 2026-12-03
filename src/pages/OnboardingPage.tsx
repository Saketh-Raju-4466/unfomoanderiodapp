import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';

const CONCERN_OPTIONS = [
  'Career & internships',
  'Academic & college pace',
  'Social media highlight reels',
  'Lifestyle & appearance',
  'Financial & salary comparison',
  'Friendships & being left out',
  'Relationships & life milestones',
  'Travel & experiences',
];

const INTERVENTION_STYLES = [
  {
    id: 'gentle',
    label: 'Gentle & reassuring',
    desc: 'Warm emotional grounding first, slow paced prompts, low pressure.',
  },
  {
    id: 'balanced',
    label: 'Balanced reflection',
    desc: 'Empathy paired with clear fact-vs-assumption reframing and one next step.',
  },
  {
    id: 'practical',
    label: 'Practical & action-oriented',
    desc: 'Concise cognitive reframing with immediate, concrete small actions.',
  },
  {
    id: 'structured',
    label: 'Structured analytical',
    desc: 'Pattern-focused breakdowns separating triggers, evidence, and personal goals.',
  },
] as const;

export function OnboardingPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [primaryConcerns, setPrimaryConcerns] = useState<string[]>([]);
  const [comparisonHabits, setComparisonHabits] = useState('');
  const [careerWorries, setCareerWorries] = useState('');
  const [lifestyleComparison, setLifestyleComparison] = useState('');
  const [relationshipFomo, setRelationshipFomo] = useState('');
  const [socialMediaHabits, setSocialMediaHabits] = useState('');
  const [personalGoals, setPersonalGoals] = useState('');
  const [preferredInterventionStyle, setPreferredInterventionStyle] = useState<
    'gentle' | 'balanced' | 'practical' | 'structured'
  >('balanced');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleConcern = (concern: string) => {
    setPrimaryConcerns((prev) =>
      prev.includes(concern) ? prev.filter((c) => c !== concern) : [...prev, concern]
    );
  };

  const totalSteps = 4;

  const handleComplete = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/auth/onboarding', {
        method: 'PUT',
        body: {
          primaryConcerns,
          comparisonHabits,
          careerWorries,
          lifestyleComparison,
          relationshipFomo,
          socialMediaHabits,
          personalGoals,
          preferredInterventionStyle,
          completed: true,
        },
      });
      if (user) {
        setUser({ ...user, onboardingCompleted: true });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save onboarding preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-6 py-12">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <span className="font-display text-xl font-semibold text-[#1F2330]">UNFOMO</span>
          <span className="font-mono text-xs text-[#676D80] tabular-nums">
            Step {step + 1} of {totalSteps}
          </span>
        </div>

        {/* Progress hairline */}
        <div className="h-1 w-full bg-[#E5E3EE] rounded-full overflow-hidden mb-8">
          <div
            className="h-full bg-[#4C5B8B] transition-all duration-200"
            style={{ width: `${((step + 1) / totalSteps) * 100}%` }}
          />
        </div>

        <div className="rounded-xl border border-[#E5E3EE] bg-white p-7 sm:p-9">
          <p className="text-xs text-[#676D80] mb-2">
            Every question is optional · Share only what feels comfortable
          </p>

          {error && (
            <div role="alert" className="mb-4 rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
              {error}
            </div>
          )}

          {step === 0 && (
            <div>
              <h1 className="font-display text-2xl sm:text-3xl text-[#1F2330] mb-2">
                Where does FOMO show up most for you right now?
              </h1>
              <p className="text-sm text-[#5A6072] mb-6">
                Select any areas that feel familiar. You can update these anytime in Settings.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {CONCERN_OPTIONS.map((item) => {
                  const active = primaryConcerns.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleConcern(item)}
                      className={`text-left rounded-lg border px-4 py-3 text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#4C5B8B] bg-[#F1F0F8] text-[#1F2330]'
                          : 'border-[#E5E3EE] bg-[#FAF9F6] text-[#4E5466] hover:bg-[#F3F2F8]'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  When do you notice comparison habits most often? (Optional)
                </label>
                <textarea
                  rows={3}
                  value={comparisonHabits}
                  onChange={(e) => setComparisonHabits(e.target.value)}
                  placeholder="e.g., Scrolling LinkedIn late at night, seeing weekend photos, or hearing classmates discuss offers…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl text-[#1F2330] mb-2">
                  Career, lifestyle, and relationship pressure
                </h1>
                <p className="text-sm text-[#5A6072]">
                  Skip any field you prefer to keep to yourself.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  Career or academic worries (Optional)
                </label>
                <textarea
                  rows={2}
                  value={careerWorries}
                  onChange={(e) => setCareerWorries(e.target.value)}
                  placeholder="e.g., Feeling behind peers on internships, promotions, or skills…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  Lifestyle or financial comparison (Optional)
                </label>
                <textarea
                  rows={2}
                  value={lifestyleComparison}
                  onChange={(e) => setLifestyleComparison(e.target.value)}
                  placeholder="e.g., Comparing travel, apartments, income, or daily routines…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  Relationship or friendship FOMO (Optional)
                </label>
                <textarea
                  rows={2}
                  value={relationshipFomo}
                  onChange={(e) => setRelationshipFomo(e.target.value)}
                  placeholder="e.g., Feeling left out of plans or comparing relationship milestones…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl text-[#1F2330] mb-2">
                  Digital habits & what matters to you
                </h1>
                <p className="text-sm text-[#5A6072]">
                  Tell UNFOMO what you are building toward so your workspace stays grounded in your goals.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  Social media habits (Optional)
                </label>
                <textarea
                  rows={3}
                  value={socialMediaHabits}
                  onChange={(e) => setSocialMediaHabits(e.target.value)}
                  placeholder="e.g., Checking Instagram first thing in the morning or refreshing LinkedIn after work…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#2F364C] mb-1.5">
                  What does a calmer next 90 days look like for you? (Optional)
                </label>
                <textarea
                  rows={3}
                  value={personalGoals}
                  onChange={(e) => setPersonalGoals(e.target.value)}
                  placeholder="e.g., Spend less energy comparing my career path, finish my portfolio, enjoy quiet weekends…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="font-display text-2xl sm:text-3xl text-[#1F2330] mb-2">
                Preferred reflection style
              </h1>
              <p className="text-sm text-[#5A6072] mb-6">
                Choose the tone that feels most helpful when you are feeling overwhelmed.
              </p>
              <div className="space-y-3">
                {INTERVENTION_STYLES.map((style) => {
                  const active = preferredInterventionStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setPreferredInterventionStyle(style.id)}
                      className={`w-full text-left rounded-lg border p-4 transition-colors ${
                        active
                          ? 'border-[#4C5B8B] bg-[#F1F0F8]'
                          : 'border-[#E5E3EE] bg-[#FAF9F6] hover:bg-[#F3F2F8]'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#1F2330]">{style.label}</p>
                      <p className="text-xs text-[#5A6072] mt-1">{style.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-[#ECEAF3] flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => (step > 0 ? setStep(step - 1) : handleComplete())}
              className="text-sm font-medium text-[#5A6072] hover:text-[#1F2330]"
            >
              {step > 0 ? 'Back' : 'Skip onboarding for now'}
            </button>

            <div className="flex items-center gap-3">
              {step < totalSteps - 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setStep(step + 1)}
                    className="rounded-lg border border-[#DCD9E8] px-4 py-2 text-sm font-medium text-[#4E5466] hover:bg-[#F3F2F8]"
                  >
                    Skip step
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(step + 1)}
                    className="rounded-lg bg-[#4C5B8B] px-5 py-2 text-sm font-medium text-white hover:bg-[#3C4973]"
                  >
                    Continue
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleComplete}
                  className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Enter UNFOMO'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
