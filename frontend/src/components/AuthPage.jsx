import { useState } from 'react';
import {
  BrainCircuit,
  Sparkles,
  Target,
  Activity,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_OPTIONS = [
  'Full-Stack Developer',
  'Software Development Engineer (SDE)',
  'Backend Engineer',
  'Frontend React Developer',
  'AI / ML Engineer',
];

export default function AuthPage() {
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    targetRole: ROLE_OPTIONS[0],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Authentication failed. Verify your credentials and backend server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl items-center px-4 py-10 sm:px-6">
      <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left Value Proposition */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Adaptive AI Technical Assessment Engine</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl leading-[1.15]">
            Master every technical interview with{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              real-time skill telemetry.
            </span>
          </h1>

          <p className="text-base text-slate-400 leading-relaxed max-w-xl">
            Practice calibrated questions across Java, MERN Stack, Databases, Operating Systems, and
            System Design. Every answer updates your live mastery curve and pinpoints exact concept
            gaps.
          </p>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 pt-2">
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 backdrop-blur-sm">
              <Target className="h-5 w-5 text-indigo-400 mb-2" />
              <h3 className="text-sm font-semibold text-white">5-Tier Difficulty Calibration</h3>
              <p className="text-xs text-slate-400 mt-1">
                Questions adapt from core fundamentals up to production architecture trade-offs.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 backdrop-blur-sm">
              <Activity className="h-5 w-5 text-emerald-400 mb-2" />
              <h3 className="text-sm font-semibold text-white">Live Mastery Radar</h3>
              <p className="text-xs text-slate-400 mt-1">
                Track exponential moving mastery and confidence scores across every topic.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="mx-auto max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-7 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600">
                  <BrainCircuit className="h-5 w-5 text-white" />
                </div>
                <span className="text-lg font-bold text-white">SkillPulse.ai</span>
              </div>

              {/* Mode Pill */}
              <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(true);
                    setError('');
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    isLogin ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(false);
                    setError('');
                  }}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    !isLogin ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            <h2 className="text-xl font-bold text-white">
              {isLogin ? 'Welcome back, Engineer' : 'Create your candidate profile'}
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-6">
              {isLogin
                ? 'Sign in to resume your adaptive interview sessions.'
                : 'Start tracking your technical readiness across domains.'}
            </p>

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Avik Mitra"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {!isLogin && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Role</label>
                  <select
                    value={form.targetRole}
                    onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {ROLE_OPTIONS.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Authenticating...'
                    : isLogin
                    ? 'Enter Interview Studio'
                    : 'Create Account & Start'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}