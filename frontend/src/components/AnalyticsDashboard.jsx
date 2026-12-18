import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Radar } from 'react-chartjs-2';
import {
  Award,
  TrendingUp,
  Layers,
  History,
  Play,
  RefreshCw,
} from 'lucide-react';
import api from '../api/client';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export default function AnalyticsDashboard({ onStartNew }) {
  const [radar, setRadar] = useState({ labels: [], masteryScores: [], confidenceFactors: [] });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  // Sync Chart.js colors whenever ThemeToggle updates the <html> class
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [radarRes, historyRes] = await Promise.all([
        api.get('/analytics/radar'),
        api.get('/analytics/history'),
      ]);

      const rData = radarRes.data || {};
      const labels = rData.labels || rData.skills || [];
      const rawMastery = rData.masteryScores || rData.mastery || [];
      const rawConfidence = rData.confidenceFactors || rData.confidence || [];

      const normalize = (arr) =>
        arr.map((v) => (v <= 1 ? Math.round(v * 100) : Math.round(v)));

      setRadar({
        labels,
        masteryScores: normalize(rawMastery),
        confidenceFactors: normalize(rawConfidence),
      });

      const hData = historyRes.data || {};
      setHistory(hData.attempts || hData.history || hData.sessions || []);
    } catch {
      // Keep graceful empty state if no sessions have been completed yet
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const hasData = radar.labels.length > 0;
  const avgMastery = hasData
    ? Math.round(radar.masteryScores.reduce((a, b) => a + b, 0) / radar.masteryScores.length)
    : 0;

  const topSkillIndex = hasData
    ? radar.masteryScores.indexOf(Math.max(...radar.masteryScores))
    : -1;
  const topSkill = topSkillIndex >= 0 ? radar.labels[topSkillIndex] : '—';

  const chartData = {
    labels: radar.labels,
    datasets: [
      {
        label: 'Mastery Score (%)',
        data: radar.masteryScores,
        backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : 'rgba(37, 99, 235, 0.14)',
        borderColor: isDark ? '#3b82f6' : '#2563eb',
        pointBackgroundColor: isDark ? '#3b82f6' : '#2563eb',
        borderWidth: 2,
      },
      {
        label: 'Confidence Factor (%)',
        data: radar.confidenceFactors,
        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.16)' : 'rgba(5, 150, 105, 0.12)',
        borderColor: isDark ? '#10b981' : '#059669',
        pointBackgroundColor: isDark ? '#10b981' : '#059669',
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      r: {
        min: 0,
        max: 100,
        ticks: {
          stepSize: 25,
          color: isDark ? '#71717a' : '#64748b',
          backdropColor: 'transparent',
          font: { size: 10, family: 'JetBrains Mono, monospace' },
        },
        grid: {
          color: isDark ? 'rgba(63, 63, 70, 0.6)' : 'rgba(203, 213, 225, 0.7)',
        },
        angleLines: {
          color: isDark ? 'rgba(63, 63, 70, 0.6)' : 'rgba(203, 213, 225, 0.7)',
        },
        pointLabels: {
          color: isDark ? '#e4e4e7' : '#1e293b',
          font: { size: 11, weight: '600', family: 'Inter, sans-serif' },
        },
      },
    },
    plugins: {
      legend: {
        labels: {
          color: isDark ? '#d4d4d8' : '#334155',
          font: { size: 12, family: 'Inter, sans-serif' },
        },
      },
    },
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <RefreshCw className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            Skill Mastery & Telemetry
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Moving mastery averages and confidence tracking across evaluated technical domains.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:hover:bg-blue-500"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>New Practice Session</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium">Evaluated Skills</span>
            <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-zinc-100">
            {radar.labels.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium">Average Mastery</span>
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {avgMastery}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span className="text-xs font-medium">Strongest Domain</span>
            <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1 truncate text-lg font-semibold text-slate-900 dark:text-zinc-100">
            {topSkill}
          </p>
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            No telemetry recorded yet
          </p>
          <p className="mt-1 mb-5 text-xs text-slate-500 dark:text-zinc-400">
            Complete your first mock interview session to populate your Skill Mastery Radar.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:hover:bg-blue-500"
          >
            <Play className="h-4 w-4" />
            <span>Start First Interview</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Radar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-6">
            <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Skill Radar Profile
            </h2>
            <div className="h-80">
              <Radar data={chartData} options={chartOptions} />
            </div>
          </div>

          {/* Skill Breakdown Bars */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-6">
            <h2 className="mb-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Domain Mastery Breakdown
            </h2>
            <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
              {radar.labels.map((skill, idx) => {
                const mastery = radar.masteryScores[idx] || 0;
                const confidence = radar.confidenceFactors[idx] || 0;
                return (
                  <div
                    key={skill}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-zinc-100">
                        {skill}
                      </span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Confidence: {confidence}%
                        </span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Mastery: {mastery}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300 dark:bg-blue-500"
                        style={{ width: `${mastery}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Recent Attempts Log */}
      {history.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600 dark:text-zinc-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Recent Evaluation History
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {history.slice(0, 10).map((item, idx) => {
              const score =
                item.score !== undefined
                  ? item.score <= 1
                    ? Math.round(item.score * 100)
                    : Math.round(item.score)
                  : null;
              return (
                <div key={item._id || idx} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-zinc-100">
                      {item.questionId?.text || item.questionText || item.skill || 'Evaluated Response'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                      {item.skill || item.questionId?.skill || 'Technical'} ·{' '}
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent'}
                    </p>
                  </div>
                  {score !== null && (
                    <span
                      className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
                        score >= 70
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400'
                          : score >= 40
                          ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-400'
                      }`}
                    >
                      {score}%
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}