import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Pause, Play } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

const SUGGESTED_ACTIONS = [
  'Put my phone in another room for 20 minutes and drink a glass of water.',
  'Step outside for a 5-minute walk without checking notifications.',
  'Spend 15 minutes on one small task that serves my own priority today.',
  'Message one trusted friend directly instead of scrolling feeds.',
];

export function EmergencyPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const startedAtRef = useRef(Date.now());

  // 6-step grounding fields
  const [triggerSituation, setTriggerSituation] = useState('');
  const [initialIntensity, setInitialIntensity] = useState(8);
  const [breathingRunning, setBreathingRunning] = useState(false);
  const [breathSeconds, setBreathSeconds] = useState(0);
  const [facts, setFacts] = useState('');
  const [assumptions, setAssumptions] = useState('');
  const [canControl, setCanControl] = useState('');
  const [cannotControl, setCannotControl] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [finalIntensity, setFinalIntensity] = useState(5);
  const [consentToStore, setConsentToStore] = useState(true);

  const [saving, setSaving] = useState(false);
  const [completedResult, setCompletedResult] = useState<{
    stored: boolean;
    intensityDelta: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!breathingRunning) return;
    const id = window.setInterval(() => {
      setBreathSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingRunning]);

  // 4s inhale, 4s hold, 6s exhale (14s cycle)
  const cyclePos = breathSeconds % 14;
  const breathPhase =
    cyclePos < 4
      ? { label: 'Breathe in slowly', count: 4 - cyclePos, scale: 'scale-110' }
      : cyclePos < 8
        ? { label: 'Hold gently', count: 8 - cyclePos, scale: 'scale-110' }
        : { label: 'Exhale steadily', count: 14 - cyclePos, scale: 'scale-95' };

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    const durationSeconds = Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000));
    try {
      const res = await apiRequest<{ stored: boolean; intensityDelta: number }>(
        '/api/interventions',
        {
          method: 'POST',
          body: {
            triggerSituation: triggerSituation.trim() || 'Sudden FOMO spike',
            initialIntensity,
            breathingCompleted: breathSeconds >= 14,
            facts,
            assumptions,
            canControl,
            cannotControl,
            nextAction,
            finalIntensity,
            durationSeconds,
            consentToStore,
          },
        }
      );
      setCompletedResult(res);
    } catch (err) {
      // Even if network is offline, complete the session calmly client-side
      setCompletedResult({
        stored: false,
        intensityDelta: initialIntensity - finalIntensity,
      });
      setError(
        err instanceof Error
          ? `${err.message} Your grounding session still completed locally.`
          : 'Completed locally without saving to server.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-[#B5543E]">
            3-Minute Guided Grounding · Works without AI
          </p>
          <h1 className="font-display text-3xl text-[#1F2330] mt-0.5">FOMO Emergency Reset</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD9E8] bg-white px-3.5 py-2 text-xs font-medium text-[#4E5466] hover:bg-[#F3F2F8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Exit anytime</span>
        </button>
      </div>

      {!completedResult && (
        <div className="space-y-2">
          <div className="flex justify-between font-mono text-xs text-[#676D80] tabular-nums">
            <span>Step {step} of 6</span>
            <span>Take this at your own speed</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#ECEAF3] overflow-hidden">
            <div
              className="h-full bg-[#4C5B8B] transition-all duration-200"
              style={{ width: `${(step / 6) * 100}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-[#E5DEC9] bg-[#FBF8EE] px-4 py-3 text-xs text-[#6E5B24]">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-[#E5E3EE] bg-white p-7 sm:p-8">
        {completedResult ? (
          <div className="space-y-5 text-center py-4">
            <CheckCircle2 className="h-10 w-10 text-[#3D7A68] mx-auto" />
            <h2 className="font-display text-2xl text-[#1F2330]">You paused and steadied yourself.</h2>
            <p className="text-sm text-[#555B6E] max-w-md mx-auto leading-relaxed">
              Intensity shifted from{' '}
              <span className="font-mono font-medium text-[#1F2330] tabular-nums">
                {initialIntensity}/10
              </span>{' '}
              to{' '}
              <span className="font-mono font-medium text-[#1F2330] tabular-nums">
                {finalIntensity}/10
              </span>
              {completedResult.intensityDelta > 0
                ? ` (−${completedResult.intensityDelta} points).`
                : '. Even when feelings linger, pausing before reacting is real progress.'}
            </p>
            {nextAction && (
              <div className="rounded-lg bg-[#F3F2F8] p-4 text-left max-w-md mx-auto">
                <p className="text-xs font-medium text-[#4C5B8B] mb-1">Your chosen next step</p>
                <p className="text-sm text-[#1F2330]">{nextAction}</p>
              </div>
            )}
            <p className="text-xs text-[#676D80]">
              {completedResult.stored
                ? 'Saved to your private intervention history with your consent.'
                : 'Completed privately without storing to the database.'}
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <Link
                to="/dashboard"
                className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973]"
              >
                Return to Dashboard
              </Link>
              <Link
                to="/jomo"
                className="rounded-lg border border-[#DCD9E8] px-4 py-2.5 text-sm font-medium text-[#2F364C] hover:bg-[#F3F2F8]"
              >
                Try an offline JOMO break
              </Link>
            </div>
          </div>
        ) : (
          <>
            {step === 1 && (
              <div className="space-y-5">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  1. Name what triggered this feeling
                </h2>
                <p className="text-sm text-[#5A6072]">
                  Naming the trigger reduces its grip. Keep it brief—one or two sentences is enough.
                </p>
                <textarea
                  rows={3}
                  value={triggerSituation}
                  onChange={(e) => setTriggerSituation(e.target.value)}
                  placeholder="e.g., Saw a classmate’s job announcement and immediately felt behind…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330]"
                />
                <div>
                  <div className="flex justify-between text-sm font-medium text-[#2F364C] mb-1.5">
                    <span>Current emotional intensity</span>
                    <span className="font-mono text-[#B5543E] tabular-nums">{initialIntensity}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={initialIntensity}
                    onChange={(e) => setInitialIntensity(Number(e.target.value))}
                    className="w-full accent-[#B5543E]"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6 text-center">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  2. Settle your nervous system (4–4–6 breathing)
                </h2>
                <p className="text-sm text-[#5A6072] max-w-md mx-auto">
                  Follow two or three slow cycles before trying to solve the thought.
                </p>

                <div className="py-6 flex flex-col items-center justify-center">
                  <div
                    className={`h-40 w-40 rounded-full border-2 border-[#4C5B8B]/40 bg-[#F1F0F8] flex flex-col items-center justify-center transition-transform duration-1000 ${
                      breathingRunning ? breathPhase.scale : 'scale-100'
                    }`}
                  >
                    <p className="text-sm font-medium text-[#283152]">
                      {breathingRunning ? breathPhase.label : 'Ready'}
                    </p>
                    <p className="font-mono text-2xl font-medium text-[#4C5B8B] tabular-nums mt-1">
                      {breathingRunning ? `${breathPhase.count}s` : '4·4·6'}
                    </p>
                  </div>
                  <p className="font-mono text-xs text-[#676D80] tabular-nums mt-4">
                    Elapsed: {breathSeconds}s
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setBreathingRunning((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-5 py-2.5 text-sm font-medium text-[#1F2330] hover:bg-[#F3F2F8]"
                >
                  {breathingRunning ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause breathing timer</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>{breathSeconds > 0 ? 'Resume breathing' : 'Start breathing guide'}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  3. Separate observable facts from assumptions
                </h2>
                <p className="text-sm text-[#5A6072]">
                  FOMO mixes what actually happened with a scary prediction about what it means.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3D7A68] mb-1.5">
                      Observable facts (what a camera would see)
                    </label>
                    <textarea
                      rows={4}
                      value={facts}
                      onChange={(e) => setFacts(e.target.value)}
                      placeholder="e.g., Two people I know posted good news today."
                      className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#9C523B] mb-1.5">
                      Assumptions my mind added
                    </label>
                    <textarea
                      rows={4}
                      value={assumptions}
                      onChange={(e) => setAssumptions(e.target.value)}
                      placeholder="e.g., I am permanently falling behind and missing my chance."
                      className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  4. What is inside and outside your control today?
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4C5B8B] mb-1.5">
                      Within my control today
                    </label>
                    <textarea
                      rows={4}
                      value={canControl}
                      onChange={(e) => setCanControl(e.target.value)}
                      placeholder="e.g., Closing the app, taking care of my energy, working on my next small step."
                      className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#676D80] mb-1.5">
                      Outside my control
                    </label>
                    <textarea
                      rows={4}
                      value={cannotControl}
                      onChange={(e) => setCannotControl(e.target.value)}
                      placeholder="e.g., Other people’s timing, social algorithms, past decisions."
                      className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  5. Choose one manageable next action
                </h2>
                <p className="text-sm text-[#5A6072]">
                  Pick one small grounded step for the next 20 minutes—or write your own.
                </p>
                <div className="space-y-2">
                  {SUGGESTED_ACTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setNextAction(a)}
                      className={`block w-full text-left rounded-lg border px-4 py-2.5 text-sm transition-colors ${
                        nextAction === a
                          ? 'border-[#4C5B8B] bg-[#F1F0F8] text-[#1F2330]'
                          : 'border-[#E5E3EE] bg-[#FAF9F6] text-[#4E5466] hover:bg-[#F3F2F8]'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="Or write your own 15-minute action…"
                  className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            {step === 6 && (
              <div className="space-y-5">
                <h2 className="font-display text-2xl text-[#1F2330]">
                  6. Check in with your intensity again
                </h2>
                <p className="text-sm text-[#5A6072]">
                  You started at{' '}
                  <span className="font-mono font-medium text-[#1F2330] tabular-nums">
                    {initialIntensity}/10
                  </span>
                  . Where does the intensity sit right now?
                </p>
                <div>
                  <div className="flex justify-between text-sm font-medium text-[#2F364C] mb-1.5">
                    <span>Current intensity</span>
                    <span className="font-mono text-[#3D7A68] tabular-nums">{finalIntensity}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={finalIntensity}
                    onChange={(e) => setFinalIntensity(Number(e.target.value))}
                    className="w-full accent-[#3D7A68]"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-lg border border-[#E5E3EE] bg-[#FAF9F6] p-4 text-xs text-[#3A4052] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentToStore}
                    onChange={(e) => setConsentToStore(e.target.checked)}
                    className="mt-0.5 accent-[#4C5B8B]"
                  />
                  <span>
                    Save this completed session to my private UNFOMO history so it can inform my
                    personal analytics. Uncheck to finish without storing any record.
                  </span>
                </label>
              </div>
            )}

            <div className="mt-8 pt-5 border-t border-[#ECEAF3] flex items-center justify-between">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="text-sm font-medium text-[#5A6072] hover:text-[#1F2330] disabled:opacity-40"
              >
                Previous step
              </button>

              {step < 6 ? (
                <button
                  type="button"
                  onClick={() => {
                    setBreathingRunning(false);
                    setStep((s) => s + 1);
                  }}
                  className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973]"
                >
                  Next step
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinish}
                  className="rounded-lg bg-[#3D7A68] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#326556] disabled:opacity-60"
                >
                  {saving ? 'Completing…' : 'Complete Session'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
