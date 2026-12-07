import { useEffect, useState } from 'react';
import { BrainCircuit, BarChart3, Play, LogOut, UserCheck } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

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
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
            <BrainCircuit className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                SkillPulse<span className="text-indigo-400">.ai</span>
              </span>
              <span
                title={apiOnline ? 'Backend API Connected (Port 5000)' : 'Backend API Unreachable'}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  apiOnline
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    apiOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                  }`}
                />
                {apiOnline ? 'API Live' : 'Offline'}
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Adaptive Technical Interview Simulator</p>
          </div>
        </div>

        {/* Navigation Switcher */}
        <nav className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          <button
            onClick={() => setActiveTab('studio')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
              activeTab === 'studio'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{inSession ? 'Live Interview' : 'Interview Studio'}</span>
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
              activeTab === 'analytics'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Skill Radar</span>
          </button>
        </nav>

        {/* User Info & Logout */}
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5">
            <UserCheck className="h-4 w-4 text-indigo-400" />
            <div className="text-left">
              <p className="text-xs font-semibold text-slate-200 leading-none">
                {user?.name || 'Candidate'}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {user?.targetRole || 'Software Engineer'}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}