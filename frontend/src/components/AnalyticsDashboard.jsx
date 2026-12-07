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
        backgroundColor: 'rgba(99, 102, 241, 0.25)',
        borderColor: 'rgba(129, 140, 248, 1)',
        pointBackgroundColor: 'rgba(129, 140, 248, 1)',
        borderWidth: 2,
      },
      {
        label: 'Confidence Factor (%)',
        data: radar.confidenceFactors,
        backgroundColor: 'rgba(16, 185, 129, 0.18)',
        borderColor: 'rgba(52, 211, 153, 1)',
        pointBackgroundColor: 'rgba(52, 211, 153, 1)',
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
          color: '#64748b',
          backdropColor: 'transparent',
          font: { size: 10 },
        },
        grid: { color: 'rgba(51, 65, 85, 0.5)' },
        angleLines: { color: 'rgba(51, 65, 85, 0.5)' },
        pointLabels: { color: '#e2e8f0', font: { size: 12, weight: '600' } },
      },
    },
    plugins: {
      legend: {
        labels: { color: '#cbd5e1', font: { size: 12 } },
      },
    },
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-indigo-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Skill Mastery & Telemetry</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time exponential moving mastery across every evaluated domain.
          </p>
        </div>
        <button
          onClick={onStartNew}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-500"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>New Practice Session</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Evaluated Skills</span>
            <Layers className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-3xl font-extrabold text-white">{radar.labels.length}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Average Mastery</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-400">{avgMastery}%</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Strongest Domain</span>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-xl font-bold text-white truncate mt-1">{topSkill}</p>
        </div>
      </div>

      {!hasData ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-12 text-center">
          <p className="text-base font-semibold text-white">No telemetry recorded yet</p>
          <p className="text-xs text-slate-400 mt-1 mb-5">
            Complete your first mock interview session to populate your Skill Mastery Radar.
          </p>
          <button
            onClick={onStartNew}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Play className="h-4 w-4" />
            <span>Launch First Interview</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Radar Chart */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-800 bg-slate-900/75 p-6 backdrop-blur-xl">
            <h2 className="text-base font-bold text-white mb-4">Skill Radar Profile</h2>
            <div className="h-80">
              <Radar data={chartData} options={chartOptions} />
            </div>
          </div>

          {/* Skill Breakdown Bars */}
          <div className="lg:col-span-6 rounded-3xl border border-slate-800 bg-slate-900/75 p-6 backdrop-blur-xl space-y-4">
            <h2 className="text-base font-bold text-white mb-2">Domain Mastery Breakdown</h2>
            <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
              {radar.labels.map((skill, idx) => {
                const mastery = radar.masteryScores[idx] || 0;
                const confidence = radar.confidenceFactors[idx] || 0;
                return (
                  <div
                    key={skill}
                    className="rounded-2xl border border-slate-800/90 bg-slate-950/70 p-4"
                  >
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-white">{skill}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-emerald-400">Confidence: {confidence}%</span>
                        <span className="font-bold text-indigo-300">Mastery: {mastery}%</span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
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
        <div className="rounded-3xl border border-slate-800 bg-slate-900/75 p-6 backdrop-blur-xl">
          <div className="flex items-center gap-2 mb-4">
            <History className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-bold text-white">Recent Evaluation History</h2>
          </div>
          <div className="divide-y divide-slate-800/80">
            {history.slice(0, 10).map((item, idx) => {
              const score =
                item.score !== undefined
                  ? item.score <= 1
                    ? Math.round(item.score * 100)
                    : Math.round(item.score)
                  : null;
              return (
                <div key={item._id || idx} className="flex items-center justify-between py-3.5 gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">
                      {item.questionId?.text || item.questionText || item.skill || 'Evaluated Response'}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {item.skill || item.questionId?.skill || 'Technical'} •{' '}
                      {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent'}
                    </p>
                  </div>
                  {score !== null && (
                    <span
                      className={`shrink-0 rounded-xl px-3 py-1 text-xs font-bold ${
                        score >= 70
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : score >= 40
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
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