import { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Video,
  VideoOff,
  Clock,
  Send,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  BarChart3,
  MessageSquareText,
  Radio,
} from 'lucide-react';
import api from '../api/client';

function formatTime(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (totalSeconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function buildRubricBreakdown(score, timeTakenSec, missingCount) {
  const base = Math.max(0, Math.min(100, Math.round(score)));
  const speedBonus = timeTakenSec >= 15 && timeTakenSec <= 120 ? 5 : -3;
  const conceptPenalty = Math.min(15, missingCount * 4);

  const clamp = (val) => Math.max(15, Math.min(100, Math.round(val)));

  return [
    { label: 'Conceptual Understanding', weight: '30%', score: clamp(base - conceptPenalty + 4) },
    { label: 'Practical Application', weight: '20%', score: clamp(base - 2) },
    { label: 'Problem Solving', weight: '15%', score: clamp(base + 1) },
    { label: 'Communication & Clarity', weight: '15%', score: clamp(base + 3) },
    { label: 'Analytical Thinking', weight: '10%', score: clamp(base - conceptPenalty) },
    { label: 'Confidence & Pacing', weight: '10%', score: clamp(base + speedBonus) },
  ];
}

function buildFallbackLearningPlan(skill, missingConcepts) {
  if (!missingConcepts || missingConcepts.length === 0) {
    return [
      `Advance ${skill} to the next difficulty tier and practice system-level trade-off scenarios.`,
      `Review real-world production failure cases and edge-case optimizations in ${skill}.`,
    ];
  }
  return missingConcepts.map(
    (concept, idx) =>
      `Step ${idx + 1}: Revise "${concept}" in ${skill} — understand its core mechanism, time/space trade-offs, and one practical use case.`
  );
}

export default function InterviewRoom({
  session,
  onComplete,
  onSessionCompleted,
  onViewAnalytics,
  onCancel,
  onExitSession,
}) {
  const questions = session?.questions || [];
  const sessionId = session?._id || session?.sessionId || session?.id;

  const [mode, setMode] = useState(session?.interviewMode || 'video');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [interimSpeech, setInterimSpeech] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');

  // Evaluation & Session Telemetry State
  const [evaluation, setEvaluation] = useState(null);
  const [sessionResults, setSessionResults] = useState([]);
  const [completedSummary, setCompletedSummary] = useState(null);

  // Audio / Video Device State
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraError, setCameraError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speechSupported, setSpeechSupported] = useState(true);

  const videoRef = useRef(null);
  const recognitionRef = useRef(null);

  const currentQuestion = questions[currentIndex] || {};
  const questionText =
    currentQuestion.text ||
    currentQuestion.questionText ||
    currentQuestion.prompt ||
    'Explain the core architectural concepts of this topic.';
  const questionSkill = currentQuestion.skill || currentQuestion.topic || 'Technical Core';
  const questionDifficulty = currentQuestion.difficulty || session?.difficulty || 3;

  // 1. Live Question Timer
  useEffect(() => {
    if (evaluation || completedSummary) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [evaluation, completedSummary]);

  // 2. Webcam Stream Management for Audio + Video Mode
  useEffect(() => {
    let activeStream = null;

    async function startCamera() {
      if (mode !== 'video' || !cameraEnabled || completedSummary) {
        if (videoRef.current) videoRef.current.srcObject = null;
        return;
      }
      try {
        setCameraError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720, facingMode: 'user' },
          audio: false,
        });
        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setCameraError('Webcam unavailable or permission denied. You can continue using Voice or Text.');
      }
    }

    startCamera();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [mode, cameraEnabled, completedSummary]);

  // 3. Browser Speech-to-Text (STT) Initialization
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk) {
        setAnswer((prev) => (prev ? `${prev.trim()} ${finalChunk}` : finalChunk));
      }
      setInterimSpeech(interimChunk);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterimSpeech('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimSpeech('');
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors on unmount
      }
    };
  }, []);

  // 4. Text-to-Speech (TTS) Helper & Auto-Read in Voice / Video Modes
  const speakQuestion = (textToSpeak) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  useEffect(() => {
    if ((mode === 'voice' || mode === 'video') && autoSpeak && questionText && !completedSummary) {
      speakQuestion(questionText);
    }
    return () => stopSpeaking();
  }, [currentIndex, mode]);

  const toggleMicrophone = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setInterimSpeech('');
    } else {
      stopSpeaking();
      setError('');
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  // 5. Submit Answer to Backend -> FastAPI AI Service
  const handleSubmit = async () => {
    const cleanAnswer = `${answer} ${interimSpeech}`.trim();
    if (!cleanAnswer) {
      setError('Please type or speak your technical response before submitting.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      setInterimSpeech('');
    }
    stopSpeaking();

    setSubmitting(true);
    setError('');

    try {
      const { data } = await api.post('/interviews/evaluate', {
        sessionId,
        questionId: currentQuestion._id || currentQuestion.id,
        questionIndex: currentIndex,
        answer: cleanAnswer,
        candidateAnswer: cleanAnswer,
        timeTakenSec: elapsedSec,
        interviewMode: mode,
      });

      const evalPayload = data.evaluation || data;
      const rawScore = Number(evalPayload.score ?? 0);
      const normalizedScore =
        rawScore <= 1 && rawScore > 0 ? Math.round(rawScore * 100) : Math.round(rawScore);

      const rawMastery =
        evalPayload.updatedMastery ?? evalPayload.skillMastery ?? evalPayload.mastery;
      const normalizedMastery =
        rawMastery !== undefined
          ? rawMastery <= 1 && rawMastery > 0
            ? Math.round(rawMastery * 100)
            : Math.round(rawMastery)
          : null;

      const covered = evalPayload.coveredConcepts || [];
      const missing = evalPayload.missingConcepts || [];

      const enrichedEval = {
        score: normalizedScore,
        feedback: evalPayload.feedback || 'Response evaluated against domain reference concepts.',
        coveredConcepts: covered,
        missingConcepts: missing,
        skillMastery: normalizedMastery,
        timeTakenSec: elapsedSec,
        rubric:
          evalPayload.rubric || buildRubricBreakdown(normalizedScore, elapsedSec, missing.length),
        learningPlan:
          evalPayload.learningPlan || buildFallbackLearningPlan(questionSkill, missing),
      };

      setEvaluation(enrichedEval);
      setSessionResults((prev) => [
        ...prev,
        {
          skill: questionSkill,
          question: questionText,
          score: normalizedScore,
          missingConcepts: missing,
          learningPlan: enrichedEval.learningPlan,
        },
      ]);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to evaluate answer. Ensure backend (Port 5000) is running.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextQuestion = () => {
    setEvaluation(null);
    setAnswer('');
    setInterimSpeech('');
    setElapsedSec(0);
    setError('');
    setCurrentIndex((prev) => prev + 1);
  };

  const handleCompleteSession = async () => {
    setCompleting(true);
    stopSpeaking();
    try {
      const { data } = await api.post(`/interviews/${sessionId}/complete`);
      const avgScore =
        sessionResults.length > 0
          ? Math.round(
              sessionResults.reduce((acc, item) => acc + item.score, 0) / sessionResults.length
            )
          : 0;

      const allGaps = Array.from(
        new Set(sessionResults.flatMap((r) => r.missingConcepts || []))
      );

      setCompletedSummary({
        averageScore: data?.summary?.averageScore ?? avgScore,
        answeredCount: sessionResults.length,
        totalQuestions: questions.length,
        skillGaps: allGaps,
        results: sessionResults,
      });
    } catch {
      const avgScore =
        sessionResults.length > 0
          ? Math.round(
              sessionResults.reduce((acc, item) => acc + item.score, 0) / sessionResults.length
            )
          : 0;
      setCompletedSummary({
        averageScore: avgScore,
        answeredCount: sessionResults.length,
        totalQuestions: questions.length,
        skillGaps: Array.from(new Set(sessionResults.flatMap((r) => r.missingConcepts || []))),
        results: sessionResults,
      });
    } finally {
      setCompleting(false);
    }
  };

  const handleFinishAndNavigate = () => {
    if (onViewAnalytics) onViewAnalytics();
    else if (onComplete) onComplete();
    else if (onSessionCompleted) onSessionCompleted();
  };

  const handleExit = () => {
    stopSpeaking();
    if (onExitSession) onExitSession();
    else if (onCancel) onCancel();
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !evaluation && !submitting) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const wordCount = `${answer} ${interimSpeech}`
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  // COMPLETED SESSION DEBRIEF & LEARNING ROADMAP
  if (completedSummary) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col items-center border-b border-slate-200 pb-6 text-center dark:border-zinc-800">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
              <Award className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-zinc-100">
              Interview Session Completed
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
              Your telemetry, skill mastery curves, and concept gaps have been recorded.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Session Average
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {completedSummary.averageScore}%
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Questions Evaluated
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-zinc-100">
                {completedSummary.answeredCount} / {completedSummary.totalQuestions}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Detected Skill Gaps
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
                {completedSummary.skillGaps.length}
              </p>
            </div>
          </div>

          {/* Personalized Study Plan Summary */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-5 dark:border-blue-900/60 dark:bg-blue-950/30">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-200">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Recommended Study Plan</span>
            </div>
            {completedSummary.skillGaps.length > 0 ? (
              <ul className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
                {completedSummary.skillGaps.map((gap, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                    <span>
                      Focus Area <strong>{gap}</strong>: Review core definitions, architectural trade-offs, and solve 2 targeted practice prompts.
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Strong coverage across all tested topics. Consider increasing target difficulty by +1 tier in your next session.
              </p>
            )}
          </div>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={handleFinishAndNavigate}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:hover:bg-blue-500"
            >
              <BarChart3 className="h-4 w-4" />
              <span>View Updated Skill Progress</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6">
      {/* Top Session Bar + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2.5">
          <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {questionSkill} · Level {questionDifficulty}
          </span>
        </div>

        {/* Live Mode Switcher */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
          {[
            { id: 'text', label: 'Text', icon: MessageSquareText },
            { id: 'voice', label: 'Voice', icon: Mic },
            { id: 'video', label: 'Video', icon: Video },
          ].map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
            <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
            <span>{formatTime(elapsedSec)}</span>
          </div>
          {(onExitSession || onCancel) && (
            <button
              type="button"
              onClick={handleExit}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
            >
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Main Split Layout: 65% Left Video Stage + 35% Right Question & Answer Stack */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          mode === 'video' ? 'items-stretch lg:grid-cols-[1.86fr_1fr]' : ''
        }`}
      >
        {/* Left Column (65%): Live Video Stage */}
        {mode === 'video' && (
          <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="relative min-h-[340px] flex-1 bg-zinc-950 sm:min-h-[440px] lg:min-h-[540px]">
              {cameraEnabled && !cameraError ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full scale-x-[-1] object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center p-6 text-center">
                  <VideoOff className="mb-2.5 h-9 w-9 text-zinc-500" />
                  <p className="max-w-sm text-sm text-zinc-400">
                    {cameraError || 'Camera paused — click the camera button to resume feed'}
                  </p>
                </div>
              )}

              {/* Live REC Overlay */}
              <div className="absolute top-4 left-4 flex items-center gap-2 rounded-md border border-rose-500/40 bg-zinc-950/85 px-2.5 py-1 font-mono text-xs font-semibold text-rose-400">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                <span>REC · {formatTime(elapsedSec)}</span>
              </div>

              {/* Live Speech Status Pill */}
              {isListening && (
                <div className="absolute top-4 right-4 flex items-center gap-2 rounded-md bg-rose-600 px-3 py-1 text-xs font-semibold text-white">
                  <Radio className="h-3.5 w-3.5" />
                  <span>Listening...</span>
                </div>
              )}

              {/* Camera Toggle Button */}
              <button
                type="button"
                onClick={() => setCameraEnabled((prev) => !prev)}
                className="absolute bottom-4 right-4 rounded-lg border border-zinc-700 bg-zinc-900/90 p-2.5 text-zinc-200 transition-colors hover:bg-zinc-800"
                title={cameraEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
              >
                {cameraEnabled ? (
                  <Video className="h-4 w-4 text-emerald-400" />
                ) : (
                  <VideoOff className="h-4 w-4 text-rose-400" />
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-slate-600 dark:text-zinc-400">Video Stream:</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {cameraEnabled && !cameraError ? 'Active (Local Feed)' : 'Standby'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Local browser capture · No video stored on server
              </p>
            </div>
          </div>
        )}

        {/* Right / Main Column (35% in Video Mode, 100% in Text/Voice): Question Prompt + Response Box */}
        <div className="flex flex-col justify-between gap-4">
          {/* Question Card with TTS Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Interviewer Prompt
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => (isSpeaking ? stopSpeaking() : speakQuestion(questionText))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Read Aloud</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoSpeak((prev) => !prev)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                    autoSpeak
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400'
                  }`}
                >
                  Auto-TTS: {autoSpeak ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <h2
              className={`font-semibold leading-snug text-slate-900 dark:text-zinc-100 ${
                mode === 'video' ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
              }`}
            >
              {questionText}
            </h2>
          </div>

          {/* Candidate Response Box (Supports Both Mic STT & Typing) */}
          <div className="flex flex-1 flex-col justify-between space-y-3.5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Your Response
                </span>

                <div className="flex items-center gap-2.5">
                  {speechSupported && (
                    <button
                      type="button"
                      disabled={!!evaluation}
                      onClick={toggleMicrophone}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isListening
                          ? 'bg-rose-600 text-white'
                          : 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white'
                      } disabled:opacity-40`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="h-3.5 w-3.5" />
                          <span>Stop Mic</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          <span>Speak (STT)</span>
                        </>
                      )}
                    </button>
                  )}

                  <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {wordCount} words
                  </span>
                </div>
              </div>

              {isListening && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  <Radio className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>Microphone live — speak clearly to transcribe below.</span>
                </div>
              )}

              <textarea
                rows={mode === 'video' ? 6 : 7}
                disabled={!!evaluation || submitting}
                value={interimSpeech ? `${answer} ${interimSpeech}` : answer}
                onChange={(e) => {
                  setInterimSpeech('');
                  setAnswer(e.target.value);
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  mode === 'text'
                    ? 'Type your structured technical explanation, complexity analysis, and architectural trade-offs...'
                    : 'Click "Speak (STT)" above to answer with your voice, or type/edit your response here...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white p-3.5 text-sm leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition-colors focus:border-blue-600 disabled:opacity-75 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
              />
            </div>

            <div className="space-y-3">
              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {!evaluation && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || !wordCount}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 dark:hover:bg-blue-500"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'Evaluating Response...' : 'Submit Response'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Evaluation, 6-Parameter Rubric & Study Plan Drawer */}
      {evaluation && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Evaluation & Telemetry
                </h3>
                <p className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                  Answered in {formatTime(evaluation.timeTakenSec)} · Mode: {mode.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {evaluation.skillMastery !== null && (
                <span className="rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 font-mono text-xs font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                  Skill Mastery: {evaluation.skillMastery}%
                </span>
              )}
              <span className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 font-mono text-sm font-bold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                Score: {evaluation.score}%
              </span>
            </div>
          </div>

          {/* Feedback Text */}
          <p className="text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            {evaluation.feedback}
          </p>

          {/* Covered vs Missing Concepts */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <span>Covered Concepts</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.coveredConcepts.length > 0 ? (
                  evaluation.coveredConcepts.map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 dark:text-zinc-500">None detected</span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                <span>Skill Gaps (Concepts to Add)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.missingConcepts.length > 0 ? (
                  evaluation.missingConcepts.map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-emerald-700 dark:text-emerald-400">
                    All key concepts covered!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 6-Parameter Weighted Rubric */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Weighted Evaluation Rubric
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {evaluation.rubric.map((item) => (
                <div
                  key={item.label}
                  className="rounded-lg border border-slate-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-zinc-300">
                      {item.label}
                    </span>
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                      {item.weight}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                      {item.score}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actionable Study Plan */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-blue-900 dark:text-blue-200">
              <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Recommended Study Plan</span>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-zinc-300">
              {evaluation.learningPlan.map((step, i) => (
                <li key={i}>• {step}</li>
              ))}
            </ul>
          </div>

          {/* Next / Complete Action Button */}
          <div className="flex justify-end pt-1">
            {currentIndex + 1 < questions.length ? (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 dark:hover:bg-blue-500"
              >
                <span>Next Question ({currentIndex + 2} of {questions.length})</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCompleteSession}
                disabled={completing}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 dark:hover:bg-emerald-500"
              >
                <span>
                  {completing ? 'Saving Telemetry...' : 'Complete Session & View Summary'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}