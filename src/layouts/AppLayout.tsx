import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Feather,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/detector', label: 'FOMO Detector', icon: Activity },
  { to: '/companion', label: 'AI Companion', icon: MessageCircle },
  { to: '/checkins', label: 'Emotional Check-in', icon: HeartPulse },
  { to: '/journal', label: 'Private Journal', icon: BookOpen },
  { to: '/journey', label: 'My Journey', icon: Compass },
  { to: '/jomo', label: 'JOMO Mode', icon: Feather },
  { to: '/analytics', label: 'Insights & Analytics', icon: BarChart3 },
  { to: '/wellness', label: 'Digital Wellness', icon: Smartphone },
  { to: '/settings', label: 'Settings & Privacy', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/detector': 'FOMO Detector & Reality Check',
  '/companion': 'AI Companion',
  '/checkins': 'Emotional Check-in',
  '/journal': 'Private Journal',
  '/journey': 'My Journey',
  '/jomo': 'JOMO Mode',
  '/emergency': '3-Minute Emergency Reset',
  '/analytics': 'Weekly Insights & Analytics',
  '/wellness': 'Digital Wellness',
  '/settings': 'Settings & Privacy Controls',
};

export function AppLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Workspace';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <nav aria-label="Primary workspace navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-[#ECEAF5] text-[#283152]'
                : 'text-[#52586B] hover:bg-[#F3F2F8] hover:text-[#1F2330]'
            }`
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1F2330] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5E3EE] bg-[#FDFCF9]">
        <div className="flex h-16 items-center justify-between px-6 border-b border-[#E5E3EE]">
          <Link
            to="/dashboard"
            className="font-display text-xl font-semibold tracking-tight text-[#1F2330] whitespace-nowrap shrink-0"
          >
            UNFOMO
          </Link>
        </div>

        <div className="px-4 pt-4">
          <Link
            to="/emergency"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B5543E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E4532] transition-colors whitespace-nowrap"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>FOMO Emergency Reset</span>
          </Link>
        </div>

        {renderSidebarLinks()}

        <div className="border-t border-[#E5E3EE] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#1F2330] truncate">{user?.displayName}</p>
              <p className="text-xs text-[#676D80] truncate">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-2 text-[#5A6072] hover:bg-[#F3F2F8] hover:text-[#1F2330] transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F2330]/35 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#FDFCF9] border-r border-[#E5E3EE] shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-[#E5E3EE]">
              <span className="font-display text-xl font-semibold text-[#1F2330]">UNFOMO</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-[#5A6072] hover:bg-[#F3F2F8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-4 pt-4">
              <Link
                to="/emergency"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#B5543E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#9E4532] transition-colors"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>FOMO Emergency Reset</span>
              </Link>
            </div>
            {renderSidebarLinks(() => setMobileOpen(false))}
            <div className="border-t border-[#E5E3EE] p-4 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1F2330] truncate">{user?.displayName}</p>
                <p className="text-xs text-[#676D80] truncate">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#5A6072] hover:bg-[#F3F2F8]"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E3EE] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-[#5A6072] hover:bg-[#F3F2F8]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-sm font-medium text-[#5A6072] truncate">
              <span className="hidden sm:inline">UNFOMO / </span>
              <span className="text-[#1F2330]">{currentTitle}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/detector"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#DCD9E8] bg-white px-3.5 py-2 text-xs font-medium text-[#2F364C] hover:bg-[#F3F2F8] transition-colors whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#4C5B8B]" />
              <span>Reality Check</span>
            </Link>
            <Link
              to="/emergency"
              className="inline-flex lg:hidden items-center gap-1.5 rounded-lg bg-[#B5543E] px-3 py-2 text-xs font-medium text-white hover:bg-[#9E4532] whitespace-nowrap"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
