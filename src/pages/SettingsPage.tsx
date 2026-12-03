import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest, downloadDataExport } from '../services/api.ts';

interface NotificationPrefs {
  allDisabled: boolean;
  dailyCheckinEnabled: boolean;
  weeklyReflectionEnabled: boolean;
  goalRemindersEnabled: boolean;
  jomoChallengesEnabled: boolean;
  frequency: 'daily' | 'weekdays' | 'weekly';
  preferredTime: string;
}

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  // Profile & AI privacy state
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [aiConsent, setAiConsent] = useState(user?.aiConsent ?? true);
  const [rememberAiContext, setRememberAiContext] = useState(user?.rememberAiContext ?? false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Notification preferences
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    allDisabled: false,
    dailyCheckinEnabled: true,
    weeklyReflectionEnabled: true,
    goalRemindersEnabled: true,
    jomoChallengesEnabled: true,
    frequency: 'daily',
    preferredTime: '19:00',
  });
  const [savingNotif, setSavingNotif] = useState(false);

  // Account deletion
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ preferences: NotificationPrefs }>('/api/auth/notifications')
      .then((res) => setPrefs(res.preferences))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ user: typeof user }>('/api/auth/profile', {
        method: 'PATCH',
        body: { displayName, bio, aiConsent, rememberAiContext },
      });
      if (res.user) setUser(res.user);
      setStatusMsg('Profile and privacy preferences updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotif(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      await apiRequest('/api/auth/notifications', { method: 'PUT', body: prefs });
      setStatusMsg('Reminder preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save reminder settings.');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleExport = async () => {
    setErrorMsg(null);
    try {
      await downloadDataExport();
      setStatusMsg('Your personal data export JSON has been downloaded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Data export failed.');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/auth/privacy/account', {
        method: 'DELETE',
        body: { password: deletePassword },
      });
      await logout();
      navigate('/');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl text-[#1F2330]">Settings & Privacy Controls</h1>
        <p className="text-sm text-[#5A6072] mt-1">
          Manage your profile, non-manipulative reminder preferences, AI consent boundaries, data
          export, and account deletion.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-4 py-3 text-sm text-[#2A5E4E]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
          {errorMsg}
        </div>
      )}

      {/* Profile & AI Privacy Controls */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-7 space-y-5"
      >
        <h2 className="font-display text-2xl text-[#1F2330]">Profile & AI Consent</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Display name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#2F364C] mb-1">Email address</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-lg border border-[#ECEAF3] bg-[#F3F2F8] px-3.5 py-2 text-sm text-[#676D80]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#2F364C] mb-1">
            Personal focus note (Optional)
          </label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="e.g., Focusing on my own career pace and calmer evenings…"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm"
          />
        </div>

        <div className="pt-4 border-t border-[#ECEAF3] space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[#1F2330]">
            <Shield className="h-4 w-4 text-[#4C5B8B]" />
            <span>External AI Processing Disclosure</span>
          </div>
          <p className="text-xs text-[#5A6072] leading-relaxed">
            When enabled, UNFOMO sends only the specific text you submit to Reality Check, AI
            Companion, AI Categorisation, or aggregated weekly counts to Google’s Gemini API.
            Private Journal entries are never sent unless you explicitly confirm opt-in per entry.
            Turning AI off switches UNFOMO seamlessly to local deterministic reflection guides.
          </p>

          <label className="flex items-start gap-3 text-sm text-[#2F364C] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={aiConsent}
              onChange={(e) => setAiConsent(e.target.checked)}
              className="mt-1 accent-[#4C5B8B]"
            />
            <span>Allow UNFOMO to process explicit reflection prompts using Gemini AI</span>
          </label>

          <label className="flex items-start gap-3 text-sm text-[#2F364C] cursor-pointer">
            <input
              type="checkbox"
              checked={rememberAiContext}
              onChange={(e) => setRememberAiContext(e.target.checked)}
              className="mt-1 accent-[#4C5B8B]"
            />
            <span>Default new AI Companion threads to remember prior messages in that thread</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
        >
          {savingProfile ? 'Saving…' : 'Save Profile & AI Controls'}
        </button>
      </form>

      {/* Notification Preferences */}
      <form
        onSubmit={handleSaveNotifications}
        className="rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-7 space-y-5"
      >
        <div>
          <h2 className="font-display text-2xl text-[#1F2330]">Optional Reminders</h2>
          <p className="text-xs text-[#676D80] mt-1">
            No guilt-based nudges, streak penalties, or manipulative re-engagement prompts.
          </p>
        </div>

        <label className="flex items-center gap-3 rounded-lg border border-[#E5E3EE] bg-[#FAF9F6] p-4 text-sm font-medium text-[#1F2330] cursor-pointer">
          <input
            type="checkbox"
            checked={prefs.allDisabled}
            onChange={(e) => setPrefs({ ...prefs, allDisabled: e.target.checked })}
            className="accent-[#4C5B8B]"
          />
          <span>Complete notification opt-out (silence all reminders)</span>
        </label>

        <div className={`space-y-3 ${prefs.allDisabled ? 'opacity-45 pointer-events-none' : ''}`}>
          {[
            { key: 'dailyCheckinEnabled', label: 'Daily emotional check-in invitation' },
            { key: 'weeklyReflectionEnabled', label: 'Weekly behavioural reflection summary' },
            { key: 'goalRemindersEnabled', label: 'Personal goal milestone check-in' },
            { key: 'jomoChallengesEnabled', label: 'Optional JOMO offline suggestions' },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 text-sm text-[#2F364C] cursor-pointer">
              <input
                type="checkbox"
                checked={prefs[key as keyof NotificationPrefs] as boolean}
                onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                className="accent-[#4C5B8B]"
              />
              <span>{label}</span>
            </label>
          ))}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">Cadence</label>
              <select
                value={prefs.frequency}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    frequency: e.target.value as NotificationPrefs['frequency'],
                  })
                }
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays only</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2F364C] mb-1">
                Preferred quiet time
              </label>
              <input
                type="time"
                value={prefs.preferredTime}
                onChange={(e) => setPrefs({ ...prefs, preferredTime: e.target.value })}
                className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingNotif}
          className="rounded-lg bg-[#4C5B8B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
        >
          {savingNotif ? 'Saving…' : 'Save Reminder Preferences'}
        </button>
      </form>

      {/* Data Portability & Permanent Deletion */}
      <section className="rounded-xl border border-[#E5E3EE] bg-white p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ECEAF3]">
          <div>
            <h2 className="font-display text-2xl text-[#1F2330]">Export your personal data</h2>
            <p className="text-xs text-[#676D80] mt-1">
              Download a complete machine-readable JSON copy of every record linked to your account.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-4 py-2.5 text-sm font-medium text-[#1F2330] hover:bg-[#F3F2F8] shrink-0"
          >
            <Download className="h-4 w-4 text-[#4C5B8B]" />
            <span>Download JSON Export</span>
          </button>
        </div>

        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div>
            <h3 className="font-display text-xl text-[#8F3A28]">Delete account permanently</h3>
            <p className="text-xs text-[#676D80] mt-1">
              This permanently removes your profile, check-ins, FOMO logs, private journals, goals,
              conversations, and insights. This action cannot be undone.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Confirm your password"
              className="flex-1 rounded-lg border border-[#E8C5BD] bg-[#FDF5F3]/50 px-3.5 py-2 text-sm text-[#1F2330]"
            />
            <button
              type="submit"
              disabled={deleting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#B5543E] px-4 py-2 text-sm font-medium text-white hover:bg-[#9E4532] disabled:opacity-60 whitespace-nowrap"
            >
              <Trash2 className="h-4 w-4" />
              <span>{deleting ? 'Deleting…' : 'Delete Account'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
