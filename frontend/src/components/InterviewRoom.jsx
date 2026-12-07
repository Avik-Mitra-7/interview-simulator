import { useEffect, useState } from 'react';
import {
  Clock,
  Send,
  CheckCircle2,
  ArrowRight,
  Award,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  BarChart3,
  RotateCcw,
} from 'lucide-react';
import api from '../api/client';

export default function InterviewRoom({ session, onExitSession, onViewAnalytics }) {
  const questions = session?.questions || [];
  const sessionId = session?._id || session?.sessionId || session?.id;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [evaluating, setEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState(null);
  const [completedSummary, setCompletedSummary] = useState(null);
  const [sessionScores, setSessionScores] = useState([]);
  const [error, setError] = useState('');

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;

  // Live stopwatch per question (pauses once evaluated)
  useEffect(() => {
    if (evaluationResult || completedSummary) return;
    const interval = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [currentIndex, evaluationResult, completedSummary]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleEvaluate = async () => {
    if (!answerText.trim()) {
      setError('Please write your technical explanation before submitting.');
      return;
    }
    setError('');
    setEvaluating(true);
    try {
      const questionId = currentQuestion?._id || currentQuestion?.questionId || currentQuestion?.id;
      const { data } = await api.post('/interviews/evaluate', {
        sessionId,
        questionId,
        answerText: answerText.trim(),
        timeTakenSec: Math.max(1, secondsElapsed),
      });

      const attempt = data.attempt || data.evaluation || data;
      const rawScore = attempt.score ?? attempt.finalScore ?? 0;
      const normalizedScore = rawScore <= 1 ? Math.round(rawScore * 100) : Math.round(rawScore);

      setSessionScores((prev) => [...prev, normalizedScore]);
      setEvaluationResult({
        score: normalizedScore,
        feedback:
          attempt.feedback ||
          data.feedback ||
          'Response evaluated and skill mastery state updated.',
        matchedConcepts: attempt.matchedConcepts || attempt.strengths || [],
        missingConcepts: attempt.missingConcepts || attempt.gaps || [],
        updatedMastery:
          data.skillState?.mastery !== undefined
            ? Math.round(data.skillState.mastery * (data.skillState.mastery <= 1 ? 100 : 1))
            : null,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Evaluation failed. Check backend console for details.'
      );
    } finally {
      setEvaluating(false);
    }
  };

  const handleNextOrFinish = async () => {
    if (!isLastQuestion) {
      setCurrentIndex((prev) => prev + 1);
      setAnswerText('');
      setSecondsElapsed(0);
      setEvaluationResult(null);
      setError('');
      return;
    }

    try {
      const { data } = await api.post(`/interviews/${sessionId}/complete`);
      setCompletedSummary(data.session || data);
    } catch {
      setCompletedSummary({ completed: true });
    }
  };

  // Session Complete Summary Screen
  if (completedSummary) {
    const avgScore =
      sessionScores.length > 0
        ? Math.round(sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length)
        : 0;

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <Award className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-white">Interview Session Completed</h2>
          <p className="text-sm text-slate-400 mt-1">
            All responses have been recorded and your Skill Radar telemetry has been updated.
          </p>

          <div className="my-7 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
              <p className="text-xs text-slate-400">Session Average Score</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-1">{avgScore}%</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
              <p className="text-xs text-slate-400">Questions Answered</p>
              <p className="text-3xl font-extrabold text-indigo-400 mt-1">{questions.length}</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              onClick={onViewAnalytics}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-500"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Inspect Updated Skill Radar</span>
            </button>
            <button
              onClick={onExitSession}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Start Another Session</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <p className="text-slate-400">No questions returned in this session.</p>
        <button
          onClick={onExitSession}
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Setup
        </button>
      </div>
    );
  }

  const progressPercent = Math.round(((currentIndex + (evaluationResult ? 1 : 0)) / questions.length) * 100);
  const questionPrompt =
    currentQuestion.text || currentQuestion.questionText || currentQuestion.question;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Top Progress & Timer Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-3.5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <div className="h-2 w-32 sm:w-48 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-mono font-semibold text-slate-200">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>{formatTime(secondsElapsed)}</span>
          </div>
          <button
            type="button"
            onClick={onExitSession}
            className="text-xs text-slate-400 hover:text-rose-400 transition"
          >
            Quit
          </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 shadow-xl backdrop-blur-xl mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="rounded-lg bg-indigo-500/15 border border-indigo-500/30 px-3 py-1 text-xs font-semibold text-indigo-300">
            {currentQuestion.skill || 'Technical Concept'}
          </span>
          {currentQuestion.subtopic && (
            <span className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
              {currentQuestion.subtopic}
            </span>
          )}
          <span className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            Difficulty {currentQuestion.difficulty || 3}/5
          </span>
        </div>

        <h2 className="text-lg sm:text-xl font-semibold text-white leading-relaxed">
          {questionPrompt}
        </h2>
      </div>

      {/* Answer Editor */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl backdrop-blur-xl">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Your Technical Response
          </label>
          <span className="text-[11px] text-slate-500">
            {answerText.trim() ? answerText.trim().split(/\s+/).length : 0} words • Ctrl + Enter to submit
          </span>
        </div>

        <textarea
          rows={6}
          disabled={Boolean(evaluationResult) || evaluating}
          placeholder="Structure your answer clearly: define the core mechanism, explain time/space or architectural trade-offs, and provide a concrete example..."
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !evaluationResult && !evaluating) {
              handleEvaluate();
            }
          }}
          className="w-full rounded-2xl border border-slate-800 bg-slate-950/90 p-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-75 leading-relaxed"
        />

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {!evaluationResult && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={evaluating || !answerText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{evaluating ? 'Evaluating Answer...' : 'Submit for AI Evaluation'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Instant AI Feedback Drawer */}
      {evaluationResult && (
        <div className="mt-6 rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-6 sm:p-7 shadow-2xl backdrop-blur-xl animate-fadeIn">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">AI Evaluation & Telemetry</h3>
                <p className="text-xs text-slate-400">Answered in {formatTime(secondsElapsed)}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {evaluationResult.updatedMastery !== null && (
                <div className="flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Skill Mastery: {evaluationResult.updatedMastery}%</span>
                </div>
              )}
              <div
                className={`rounded-2xl px-4 py-2 text-lg font-extrabold ${
                  evaluationResult.score >= 70
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : evaluationResult.score >= 40
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                }`}
              >
                {evaluationResult.score}%
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed mb-4">{evaluationResult.feedback}</p>

          {(evaluationResult.matchedConcepts.length > 0 ||
            evaluationResult.missingConcepts.length > 0) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-5">
              {evaluationResult.matchedConcepts.length > 0 && (
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                  <p className="text-xs font-semibold text-emerald-400 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Covered Concepts</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluationResult.matchedConcepts.map((c, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {evaluationResult.missingConcepts.length > 0 && (
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3.5">
                  <p className="text-xs font-semibold text-amber-400 mb-2">Key Concepts to Add</p>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluationResult.missingConcepts.map((c, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleNextOrFinish}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <span>{isLastQuestion ? 'Complete Session & View Summary' : 'Next Question'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}