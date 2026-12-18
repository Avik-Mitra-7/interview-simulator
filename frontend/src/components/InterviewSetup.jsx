import { useState } from 'react';
import {
  Plus,
  X,
  Layers,
  Gauge,
  Play,
  Code2,
  Database,
  Cpu,
  Brain,
  MessageSquareText,
  Mic,
  Video,
  AlertCircle,
} from 'lucide-react';
import api from '../api/client';

const AVAILABLE_SKILLS = [
  'Linear & Logistic Regression',
  'Regularization (L1 & L2)',
  'Decision Trees & Boosting',
  'Support Vector Machines (SVM)',
  'Unsupervised Learning & PCA',
  'Java',
  'JavaScript',
  'React.js',
  'Node.js',
  'MongoDB',
  'SQL & DBMS',
  'Data Structures & Algorithms',
  'Operating Systems',
  'System Design',
];

const ROLE_PRESETS = [
  {
    title: 'Machine Learning Applications',
    icon: Brain,
    skills: [
      'Linear & Logistic Regression',
      'Regularization (L1 & L2)',
      'Decision Trees & Boosting',
      'Support Vector Machines (SVM)',
    ],
    difficulty: 3,
  },
  {
    title: 'MERN Full-Stack',
    icon: Code2,
    skills: ['JavaScript', 'React.js', 'Node.js', 'MongoDB'],
    difficulty: 3,
  },
  {
    title: 'Core CS & SDE',
    icon: Cpu,
    skills: ['Java', 'Data Structures & Algorithms', 'Operating Systems', 'SQL & DBMS'],
    difficulty: 3,
  },
  {
    title: 'Backend & Databases',
    icon: Database,
    skills: ['Node.js', 'SQL & DBMS', 'MongoDB', 'System Design'],
    difficulty: 4,
  },
];

const INTERVIEW_MODES = [
  {
    id: 'text',
    label: 'Text Mode',
    badge: 'Typing & Code',
    desc: 'Type structured technical answers under a live timer.',
    icon: MessageSquareText,
  },
  {
    id: 'voice',
    label: 'Voice-Only Mode',
    badge: 'TTS + Mic STT',
    desc: 'Questions are read aloud; speak your answer via microphone.',
    icon: Mic,
  },
  {
    id: 'video',
    label: 'Audio + Video Mode',
    badge: 'Webcam + Mic',
    desc: 'Full simulated video interview with live camera feed and voice.',
    icon: Video,
  },
];

const DIFFICULTY_META = {
  1: { label: 'Level 1 — Foundations', desc: 'Syntax, definitions, and core concepts' },
  2: { label: 'Level 2 — Junior Dev', desc: 'Practical usage and standard workflows' },
  3: { label: 'Level 3 — Mid-Level Engineer', desc: 'Debugging, optimization, and model trade-offs' },
  4: { label: 'Level 4 — Senior Engineer', desc: 'Concurrency, scalability, and deep internals' },
  5: { label: 'Level 5 — Architect', desc: 'Distributed trade-offs and edge-case resilience' },
};

export default function InterviewSetup({ onSessionStarted }) {
  const [selectedSkills, setSelectedSkills] = useState([
    'Linear & Logistic Regression',
    'Regularization (L1 & L2)',
    'Decision Trees & Boosting',
  ]);
  const [customSkill, setCustomSkill] = useState('');
  const [difficulty, setDifficulty] = useState(3);
  const [questionsPerSkill, setQuestionsPerSkill] = useState(1);
  const [interviewMode, setInterviewMode] = useState('video');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleAddCustomSkill = (e) => {
    e.preventDefault();
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!selectedSkills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSelectedSkills([...selectedSkills, trimmed]);
    }
    setCustomSkill('');
  };

  const applyPreset = (preset) => {
    setSelectedSkills(preset.skills);
    setDifficulty(preset.difficulty);
    setError('');
  };

  const handleStart = async () => {
    if (selectedSkills.length === 0) {
      setError('Select at least one technical skill to generate your interview.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/interviews/start', {
        targetSkills: selectedSkills,
        difficulty,
        questionsPerSkill,
      });
      const sessionObj = data.session || data;
      onSessionStarted({ ...sessionObj, interviewMode });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to initialize interview session. Ensure backend is running on Port 5000.'
      );
    } finally {
      setLoading(false);
    }
  };

  const totalQuestions = selectedSkills.length * questionsPerSkill;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <div className="mb-8 border-b border-slate-200 pb-5 dark:border-zinc-800">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
          Configure Technical Interview
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Choose your response format, select target domains, and set question depth before starting.
        </p>
      </div>

      {/* 1. Interview Mode Selector */}
      <div className="mb-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          1. Interview Mode
        </h2>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {INTERVIEW_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = interviewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setInterviewMode(mode.id)}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      active
                        ? 'border-blue-200 bg-blue-100/80 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {mode.badge}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    {mode.label}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                    {mode.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Quick Subject Presets */}
      <div className="mb-8">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          2. Domain Presets
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.title}
                type="button"
                onClick={() => applyPreset(preset)}
                className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-500"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-blue-600 group-hover:text-white dark:bg-zinc-800 dark:text-zinc-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    {preset.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-zinc-400">
                    {preset.skills.join(', ')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Skills & Calibration Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Skill Selection Panel */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-slate-600 dark:text-zinc-400" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                3. Focus Topics
              </h2>
            </div>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {selectedSkills.length} selected
            </span>
          </div>

          <div className="mb-5 flex flex-wrap gap-2">
            {AVAILABLE_SKILLS.map((skill) => {
              const active = selectedSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddCustomSkill} className="flex gap-2">
            <input
              type="text"
              placeholder="Add custom topic (e.g., K-Means Clustering, Neural Networks, Docker)..."
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-blue-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>

          {selectedSkills.length > 0 && (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-zinc-800">
              <p className="mb-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
                Active Topic Queue:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      aria-label={`Remove ${skill}`}
                      className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-zinc-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Calibration & Launch Panel */}
        <div className="flex flex-col justify-between space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-5">
          <div className="space-y-6">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Gauge className="h-4 w-4 text-slate-600 dark:text-zinc-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  4. Target Difficulty
                </h2>
              </div>

              <div className="mb-3 grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`rounded-lg py-2 font-mono text-sm font-semibold transition-colors ${
                      difficulty === lvl
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  {DIFFICULTY_META[difficulty].label}
                </p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                  {DIFFICULTY_META[difficulty].desc}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  5. Questions Per Topic
                </label>
                <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400">
                  {questionsPerSkill} {questionsPerSkill === 1 ? 'question' : 'questions'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionsPerSkill(count)}
                    className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                      questionsPerSkill === count
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    {count} / topic
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3.5 border-t border-slate-200 pt-5 dark:border-zinc-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Selected Mode</span>
              <span className="font-mono font-semibold uppercase text-slate-900 dark:text-zinc-100">
                {interviewMode}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Total Questions</span>
              <span className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100">
                {totalQuestions} Questions
              </span>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleStart}
              disabled={loading || selectedSkills.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{loading ? 'Preparing Session...' : 'Start Interview'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}