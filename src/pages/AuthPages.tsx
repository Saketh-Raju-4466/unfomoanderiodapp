import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col justify-between px-6 py-10">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-block font-display text-2xl font-semibold text-[#1F2330] mb-10"
        >
          UNFOMO
        </Link>

        <div className="rounded-xl border border-[#E5E3EE] bg-white p-7 sm:p-8">
          <h1 className="font-display text-2xl sm:text-3xl text-[#1F2330] mb-2">{title}</h1>
          <p className="text-sm text-[#5A6072] mb-6 leading-relaxed">{subtitle}</p>
          {children}
        </div>
      </div>

      <p className="text-center text-xs text-[#72788A] mt-8">
        UNFOMO · Private behavioural wellness · Your data belongs solely to you
      </p>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(user.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue your reflections at your own pace."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-[#2F364C] mb-1.5">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#2F364C]">
              Password
            </label>
            <Link to="/reset-password" className="text-xs font-medium text-[#4C5B8B] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60 transition-colors"
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>

        <p className="text-center text-sm text-[#5A6072] pt-2">
          New to UNFOMO?{' '}
          <Link to="/register" className="font-medium text-[#4C5B8B] hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register(email, password, displayName);
      navigate('/onboarding');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your private space"
      subtitle="No social feed, no follower counts—just tools to understand and move beyond FOMO."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="reg-name" className="block text-sm font-medium text-[#2F364C] mb-1.5">
            What should we call you?
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="First name or preferred name"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#2F364C] mb-1.5">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-[#2F364C] mb-1.5">
            Password (8+ characters)
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#2F364C] mb-1.5">
            Confirm password
          </label>
          <input
            id="reg-confirm"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60 transition-colors"
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </button>

        <p className="text-center text-sm text-[#5A6072] pt-2">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#4C5B8B] hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [step, setStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; localResetToken?: string }>(
        '/api/auth/password-reset/request',
        { method: 'POST', body: { email } }
      );
      setMessage(res.message);
      if (res.localResetToken) {
        setToken(res.localResetToken);
      }
      setStep('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/password-reset/confirm', {
        method: 'POST',
        body: { token, newPassword },
      });
      setMessage(res.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Generate a one-time reset token to regain access to your account."
    >
      {error && (
        <div role="alert" className="mb-4 rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-4 py-3 text-sm text-[#8F3A28]">
          {error}
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-lg border border-[#CBE2D9] bg-[#F2F9F6] px-4 py-3 text-sm text-[#2A5E4E]">
          {message}
        </div>
      )}

      {step === 'request' && (
        <form onSubmit={handleRequest} className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-[#2F364C] mb-1.5">
              Account email
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
          >
            {submitting ? 'Generating token…' : 'Request reset token'}
          </button>
          <p className="text-center text-sm text-[#5A6072]">
            <Link to="/login" className="font-medium text-[#4C5B8B] hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      )}

      {step === 'confirm' && (
        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label htmlFor="reset-token" className="block text-sm font-medium text-[#2F364C] mb-1.5">
              One-time reset token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your reset token"
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-xs text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reset-new-pw" className="block text-sm font-medium text-[#2F364C] mb-1.5">
              New password (8+ characters)
            </label>
            <input
              id="reset-new-pw"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-60"
          >
            {submitting ? 'Updating password…' : 'Set new password'}
          </button>
        </form>
      )}

      {step === 'done' && (
        <Link
          to="/login"
          className="block w-full text-center rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973]"
        >
          Continue to sign in
        </Link>
      )}
    </AuthShell>
  );
}
