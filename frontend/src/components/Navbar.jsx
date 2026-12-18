import { useEffect, useState } from 'react';
import { Terminal, BarChart3, Play, LogOut, User } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';

export default function Navbar({ activeTab, setActiveTab, inSession }) {
  const { user, logout } = useAuth();
  const [apiOnline, setApiOnline] = useState(true);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');
        await axios.get(`${base}/health`, { timeout: 2500 });
        setApiOnline(true);
      } catch {
        setApiOnline(false);
      }
    };
    checkHealth();
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white transition-colors dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
                SkillPulse
              </span>
              <span
                title={apiOnline ? 'Backend API Connected (Port 5000)' : 'Backend API Unreachable'}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  apiOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400'
                    : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    apiOnline ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                {apiOnline ? 'Connected' : 'Offline'}
              </span>
            </div>
            <p className="hidden text-xs text-slate-500 dark:text-zinc-400 sm:block">
              Technical Interview Simulator
            </p>
          </div>
        </div>

        {/* Navigation Segmented Control */}
        <nav className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'studio'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{inSession ? 'Live Session' : 'Interview Setup'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === 'analytics'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Skill Progress</span>
          </button>
        </nav>

        {/* Right Controls: Theme Toggle, Candidate Profile & Logout */}
        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-950 md:flex">
            <User className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
            <div className="text-left">
              <p className="text-xs font-medium leading-none text-slate-800 dark:text-zinc-200">
                {user?.name || 'Candidate'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                {user?.targetRole || 'Software Engineer'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}