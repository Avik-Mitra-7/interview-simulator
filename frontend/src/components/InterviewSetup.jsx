import { useState } from 'react';
import {
  Sparkles,
  Plus,
  X,
  Layers,
  Gauge,
  Play,
  Code2,
  Database,
  Cpu,
  AlertCircle,
} from 'lucide-react';
import api from '../api/client';

const AVAILABLE_SKILLS = [
  'Java',
  'JavaScript',
  'React.js',
  'Node.js',
  'MongoDB',
  'SQL & DBMS',
  'Data Structures & Algorithms',
  'Operating Systems',
  'Computer Networks',
  'Object-Oriented Programming',
  'System Design',
  'Python',
];

const ROLE_PRESETS = [
  {
    title: 'MERN Full-Stack',
    icon: Code2,
    skills: ['JavaScript', 'React.js', 'Node.js', 'MongoDB'],
    difficulty: 3,
  },
  {
    title: 'Core CS & SDE',
    icon: Cpu,
    skills: ['Java', 'Data Structures & Algorithms', 'Operating Systems', 'Object-Oriented Programming'],
    difficulty: 3,
  },
  {
    title: 'Backend & Databases',
    icon: Database,
    skills: ['Node.js', 'SQL & DBMS', 'MongoDB', 'Computer Networks'],
    difficulty: 4,
  },
];

const DIFFICULTY_META = {
  1: { label: 'Level 1 • Foundations', desc: 'Syntax, definitions, and core concepts' },
  2: { label: 'Level 2 • Junior Dev', desc: 'Practical usage and standard workflows' },
  3: { label: 'Level 3 • Mid-Level SDE', desc: 'Debugging, optimization, and design patterns' },
  4: { label: 'Level 4 • Senior Engineer', desc: 'Concurrency, scalability, and deep internals' },
  5: { label: 'Level 5 • Architect', desc: 'Distributed trade-offs and edge-case resilience' },
};

export default function InterviewSetup({ onSessionStarted }) {
  const [selectedSkills, setSelectedSkills] = useState(['Java', 'React.js', 'SQL & DBMS']);
  const [customSkill, setCustomSkill] = useState('');
  const [difficulty, setDifficulty] = useState(3);
  const [questionsPerSkill, setQuestionsPerSkill] = useState(2);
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
      onSessionStarted(sessionObj);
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300 mb-3">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Configure Adaptive Session</span>
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          Build Your Mock Technical Interview
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Choose a role preset or customize your skill stack, target difficulty, and session length.
        </p>
      </div>

      {/* Quick Presets */}
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Quick Track Presets
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {ROLE_PRESETS.map((preset) => {
            const Icon = preset.icon;
            return (
              <button
                key={preset.title}
                type="button"
                onClick={() => applyPreset(preset)}
                className="group flex items-start gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-left transition hover:border-indigo-500/50 hover:bg-slate-900"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{preset.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                    {preset.skills.join(' • ')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Skill Selection Panel */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-400" />
              <h2 className="text-base font-semibold text-white">1. Select Focus Skills</h2>
            </div>
            <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-indigo-300">
              {selectedSkills.length} selected
            </span>
          </div>

          {/* Skill Chips */}
          <div className="flex flex-wrap gap-2 mb-5">
            {AVAILABLE_SKILLS.map((skill) => {
              const active = selectedSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-indigo-400'
                      : 'border border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>

          {/* Add Custom Skill */}
          <form onSubmit={handleAddCustomSkill} className="flex gap-2">
            <input
              type="text"
              placeholder="Add custom topic (e.g., Docker, REST APIs, GraphQL)..."
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>

          {/* Active Selection Summary */}
          {selectedSkills.length > 0 && (
            <div className="mt-5 border-t border-slate-800/80 pt-4">
              <p className="text-[11px] font-medium text-slate-400 mb-2">Active Queue:</p>
              <div className="flex flex-wrap gap-1.5">
                {selectedSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-200"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => toggleSkill(skill)}
                      className="text-indigo-400 hover:text-white"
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
        <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl space-y-6">
          <div className="space-y-6">
            {/* Difficulty Selector */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Gauge className="h-4 w-4 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">2. Target Difficulty</h2>
              </div>

              <div className="grid grid-cols-5 gap-2 mb-3">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`rounded-xl py-2.5 text-sm font-bold transition ${
                      difficulty === lvl
                        ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25'
                        : 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <p className="text-xs font-semibold text-emerald-400">
                  {DIFFICULTY_META[difficulty].label}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{DIFFICULTY_META[difficulty].desc}</p>
              </div>
            </div>

            {/* Questions Per Skill */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-white">3. Questions Per Skill</label>
                <span className="text-xs font-bold text-indigo-400">
                  {questionsPerSkill} {questionsPerSkill === 1 ? 'question' : 'questions'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setQuestionsPerSkill(count)}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      questionsPerSkill === count
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-800 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    {count} / skill
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Launch Box */}
          <div className="border-t border-slate-800 pt-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Total Interview Questions</span>
              <span className="font-bold text-white text-sm">{totalQuestions} Questions</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Estimated Duration</span>
              <span className="font-medium text-slate-300">~{totalQuestions * 2} mins</span>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleStart}
              disabled={loading || selectedSkills.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{loading ? 'Generating Questions...' : 'Start Live Interview'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}