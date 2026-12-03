import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const PROCESS_STEPS = [
  {
    num: '01.',
    stage: 'Trigger',
    detail:
      'Capture the exact moment comparison appears—whether from LinkedIn announcements, group chats, career timelines, or lifestyle feeds.',
  },
  {
    num: '02.',
    stage: 'Understand',
    detail:
      'Separate the raw emotion from the story behind it. Track trigger patterns and emotional intensity over weeks instead of guessing.',
  },
  {
    num: '03.',
    stage: 'Challenge',
    detail:
      'Use UNFOMO’s AI Reality Check to untangle observable facts from untested assumptions without toxic positivity or clinical labels.',
  },
  {
    num: '04.',
    stage: 'Act',
    detail:
      'Replace anxious scrolling with one grounded 15-minute step toward your own goal, a 3-minute emergency reset, or a quiet JOMO ritual.',
  },
  {
    num: '05.',
    stage: 'Reflect',
    detail:
      'Measure yourself strictly against your own past progress through private journaling, personal milestones, and honest weekly summaries.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [heroImgError, setHeroImgError] = useState(false);
  const [jomoImgError, setJomoImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1F2330]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E3EE]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-semibold tracking-tight text-[#1F2330] whitespace-nowrap shrink-0"
          >
            UNFOMO
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#555B6E]">
            <a href="#process" className="hover:text-[#1F2330] transition-colors whitespace-nowrap shrink-0">
              Process
            </a>
            <a href="#capabilities" className="hover:text-[#1F2330] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#privacy" className="hover:text-[#1F2330] transition-colors whitespace-nowrap shrink-0">
              Privacy
            </a>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="hover:text-[#1F2330] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Workspace' : 'Sign in'}
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center justify-center rounded-lg bg-[#4C5B8B] px-4 py-2 text-sm font-medium text-white hover:bg-[#3C4973] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Start Your Pace'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#4C5B8B] mb-4">
              Your life. Your pace. Your journey.
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.35rem] leading-[1.12] tracking-tight text-[#1F2330] mb-6">
              Step out of constant comparison and return to your own timeline.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#52586B] max-w-xl mb-8">
              UNFOMO is a calm behavioural wellness platform built to help you recognize social,
              career, financial, and lifestyle FOMO, test anxious assumptions against reality, and
              build steady momentum at your own rhythm.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4C5B8B] px-6 py-3 text-sm font-medium text-white hover:bg-[#3C4973] transition-colors whitespace-nowrap"
              >
                <span>{user ? 'Go to Your Dashboard' : 'Create Private Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#process"
                className="inline-flex items-center gap-2 rounded-lg border border-[#DCD9E8] bg-white px-5 py-3 text-sm font-medium text-[#2F364C] hover:bg-[#F3F2F8] transition-colors whitespace-nowrap"
              >
                Explore the 5-Step Method
              </a>
            </div>
            <p className="mt-6 text-xs text-[#6B7185]">
              Private by default · No social feeds or public rankings · Works offline during FOMO spikes
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-[#E5E3EE] bg-[#EFEFF5]">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/hero_calm_horizon_1796203889387.jpg"
                  alt="Calm morning light across a stone desk with tea and an open notebook"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#F1EFF8] to-[#E6EAF4]">
                  <p className="font-display text-2xl text-[#2F364C]">Quiet space for clarity</p>
                  <p className="text-sm text-[#5A6072] mt-2">
                    Trigger · Understand · Challenge · Act · Reflect
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Behavioural Process Section */}
      <section id="process" className="border-t border-[#E5E3EE] bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="max-w-2xl mb-14">
            <p className="text-sm font-medium text-[#4C5B8B] mb-2">Behavioural Architecture</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#1F2330] mb-4">
              A grounded path from sudden FOMO to steady self-trust.
            </h2>
            <p className="text-base text-[#555B6E] leading-relaxed">
              The goal is not disconnecting from society or pretending ambition does not matter.
              It is noticing when comparison hijacks your perspective and choosing a deliberate response.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            {PROCESS_STEPS.map((item) => (
              <div
                key={item.stage}
                className="rounded-xl border border-[#E5E3EE] bg-[#FAF9F6] p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="font-mono text-xs text-[#4C5B8B] tabular-nums mb-2">{item.num}</p>
                  <h3 className="font-display text-xl text-[#1F2330] mb-3">{item.stage}</h3>
                  <p className="text-sm leading-relaxed text-[#555B6E]">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Signature Feature Spotlight + Capabilities */}
      <section id="capabilities" className="border-t border-[#E5E3EE] bg-[#FAF9F6] py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start mb-20">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-[#4C5B8B] mb-2">Signature Reflection Tool</p>
              <h2 className="font-display text-3xl sm:text-4xl text-[#1F2330] mb-4">
                AI Reality Check for real-world comparison moments.
              </h2>
              <p className="text-base text-[#555B6E] leading-relaxed mb-6">
                Type the exact thought keeping you unsettled. UNFOMO separates observable facts from
                untested assumptions, surfaces common comparison traps without diagnosing, and leaves
                you with one manageable next step.
              </p>
              <ul className="space-y-3 text-sm text-[#3A4052]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#3D7A68] mt-0.5 shrink-0" />
                  <span>Empathetic, non-clinical language with zero empty clichés</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#3D7A68] mt-0.5 shrink-0" />
                  <span>Deterministic offline reflection fallback whenever AI is unavailable</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#3D7A68] mt-0.5 shrink-0" />
                  <span>Built-in crisis safety routing if you ever express acute distress</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-[#E5E3EE] bg-white p-7 sm:p-8">
              <p className="text-xs font-mono text-[#6B7185] mb-3">
                Example reflection · Career comparison
              </p>
              <p className="font-display text-xl text-[#1F2330] mb-6">
                “Everyone in my college is getting internships. I feel like I’m wasting my time.”
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#ECEAF3] text-sm">
                <div>
                  <p className="font-semibold text-[#1F2330] mb-2">Observable facts</p>
                  <p className="text-[#555B6E] leading-relaxed">
                    Several peers recently posted internship offers, and you are actively building
                    toward your own next opportunity.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#1F2330] mb-2">Assumptions to question</p>
                  <p className="text-[#555B6E] leading-relaxed">
                    Equating visible announcements with “everyone” and treating a different hiring
                    timeline as wasted effort.
                  </p>
                </div>
                <div className="sm:col-span-2 pt-4 border-t border-[#ECEAF3]">
                  <p className="font-semibold text-[#1F2330] mb-1.5">One realistic next action</p>
                  <p className="text-[#555B6E] leading-relaxed">
                    Close LinkedIn for the evening and spend 25 minutes refining one portfolio
                    project or drafting two thoughtful outreach notes aligned with your own goals.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* JOMO & Modules Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E5E3EE] bg-[#EFEFF5] min-h-[280px]">
              {!jomoImgError ? (
                <img
                  src="/src/assets/images/jomo_quiet_retreat_1796203890401.jpg"
                  alt="Sunlit window alcove overlooking misty hills for restorative offline time"
                  referrerPolicy="no-referrer"
                  onError={() => setJomoImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-center">
                  <p className="font-display text-xl text-[#2F364C]">The Joy of Missing Out</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="rounded-xl border border-[#E5E3EE] bg-white p-6">
                <h3 className="font-display text-lg text-[#1F2330] mb-2">3-Minute Emergency Reset</h3>
                <p className="text-sm text-[#555B6E] leading-relaxed">
                  Guided breathing, fact-vs-assumption sorting, and a circle of control exercise
                  that works instantly—even without an internet AI connection.
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E3EE] bg-white p-6">
                <h3 className="font-display text-lg text-[#1F2330] mb-2">Daily Check-ins & Analytics</h3>
                <p className="text-sm text-[#555B6E] leading-relaxed">
                  Log multiple emotional check-ins per day, view calendar patterns, and generate
                  weekly summaries distinguishing real records from AI interpretations.
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E3EE] bg-white p-6">
                <h3 className="font-display text-lg text-[#1F2330] mb-2">My Journey, Not Theirs</h3>
                <p className="text-sm text-[#555B6E] leading-relaxed">
                  Track personal goals, milestones, and achievements with zero public leaderboards
                  or social comparison rankings.
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E3EE] bg-white p-6">
                <h3 className="font-display text-lg text-[#1F2330] mb-2">JOMO & Digital Wellness</h3>
                <p className="text-sm text-[#555B6E] leading-relaxed">
                  Practice guilt-free daily and weekly offline activities, log digital breaks, and
                  notice how your mood shifts before and after stepping away.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Ethical Commitment */}
      <section id="privacy" className="border-t border-[#E5E3EE] bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-1">
              <p className="text-sm font-medium text-[#4C5B8B] mb-2">Privacy & Safety</p>
              <h2 className="font-display text-3xl text-[#1F2330] mb-3">
                Built for sensitive personal reflection.
              </h2>
              <p className="text-sm text-[#555B6E] leading-relaxed">
                Emotional records deserve respect—not manipulative streak notifications or opaque
                data sharing.
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E3EE] bg-[#FAF9F6] p-6">
              <Lock className="h-5 w-5 text-[#4C5B8B] mb-3" />
              <h3 className="font-display text-lg text-[#1F2330] mb-2">Private Journals Stay Private</h3>
              <p className="text-sm text-[#555B6E] leading-relaxed">
                Your journal entries remain strictly in your private account and are never sent to
                external AI services unless you explicitly opt in on a specific entry.
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E3EE] bg-[#FAF9F6] p-6">
              <ShieldCheck className="h-5 w-5 text-[#3D7A68] mb-3" />
              <h3 className="font-display text-lg text-[#1F2330] mb-2">Full Export & Deletion</h3>
              <p className="text-sm text-[#555B6E] leading-relaxed">
                Export your complete behavioural history as JSON or permanently delete your account
                and all records at any time from Privacy Controls.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E3EE] bg-[#FAF9F6] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7185]">
          <div className="flex items-center gap-3">
            <span className="font-display text-sm font-semibold text-[#1F2330]">UNFOMO</span>
            <span aria-hidden="true">·</span>
            <span>Your life. Your pace. Your journey.</span>
          </div>
          <p className="text-center sm:text-right">
            Behavioural wellness reflection platform · Not a substitute for licensed medical or mental healthcare.
          </p>
        </div>
      </footer>
    </div>
  );
}
