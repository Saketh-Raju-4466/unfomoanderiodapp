import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { AppLayout } from './layouts/AppLayout.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { FomoDetectorPage } from './pages/FomoDetectorPage.tsx';
import { CompanionPage } from './pages/CompanionPage.tsx';
import { CheckinsPage } from './pages/CheckinsPage.tsx';
import { JournalPage } from './pages/JournalPage.tsx';
import { JourneyPage } from './pages/JourneyPage.tsx';
import { JomoPage } from './pages/JomoPage.tsx';
import { EmergencyPage } from './pages/EmergencyPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { DigitalWellnessPage } from './pages/DigitalWellnessPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-[#5A6072]">
        Loading your workspace…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={user.onboardingCompleted ? '/dashboard' : '/onboarding'} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />

          {/* Protected Workspace Shell */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/detector" element={<FomoDetectorPage />} />
            <Route path="/companion" element={<CompanionPage />} />
            <Route path="/checkins" element={<CheckinsPage />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/journey" element={<JourneyPage />} />
            <Route path="/jomo" element={<JomoPage />} />
            <Route path="/emergency" element={<EmergencyPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/wellness" element={<DigitalWellnessPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
