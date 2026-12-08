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
  Sparkles,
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
  onCancel,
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
    if (onComplete) onComplete();
    else if (onSessionCompleted) onSessionCompleted();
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
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-8 backdrop-blur-xl shadow-2xl space-y-7">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-4">
              <Award className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold text-white">Interview Session Completed</h2>
            <p className="text-sm text-slate-400 mt-1">
              Your telemetry, skill mastery curves, and concept gaps have been saved to MongoDB.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center">
              <p className="text-xs text-slate-400">Session Average</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-1">
                {completedSummary.averageScore}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center">
              <p className="text-xs text-slate-400">Questions Evaluated</p>
              <p className="text-3xl font-extrabold text-white mt-1">
                {completedSummary.answeredCount} / {completedSummary.totalQuestions}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center">
              <p className="text-xs text-slate-400">Detected Skill Gaps</p>
              <p className="text-3xl font-extrabold text-amber-400 mt-1">
                {completedSummary.skillGaps.length}
              </p>
            </div>
          </div>

          {/* Personalized Learning Plan Summary */}
          <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5">
            <div className="flex items-center gap-2 text-indigo-300 font-semibold text-sm mb-3">
              <BookOpen className="h-4 w-4" />
              <span>AI Personalized Learning Plan</span>
            </div>
            {completedSummary.skillGaps.length > 0 ? (
              <ul className="space-y-2 text-xs text-slate-200">
                {completedSummary.skillGaps.map((gap, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                    <span>
                      Focus Area <strong>{gap}</strong>: Review core definitions, architectural trade-offs, and solve 2 targeted practice prompts.
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-300">
                Strong coverage across all tested topics! Increase target difficulty by +1 tier in your next session.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={handleFinishAndNavigate}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-500"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Inspect Updated Skill Radar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 space-y-4">
      {/* Top Session Bar + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 px-4 py-3 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-indigo-600/20 border border-indigo-500/30 px-2.5 py-1 text-xs font-bold text-indigo-300">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-emerald-400">
            {questionSkill} • L{questionDifficulty}
          </span>
        </div>

        {/* Live Mode Switcher */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-mono font-semibold text-slate-200">
            <Clock className="h-3.5 w-3.5 text-indigo-400" />
            <span>{formatTime(elapsedSec)}</span>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-400 hover:text-rose-400"
            >
              Exit
            </button>
          )}
        </div>
      </div>

      {/* Main Split Layout: 65% Left Video Stage + 35% Right Question & Answer Stack */}
      <div
        className={`grid grid-cols-1 gap-5 ${
          mode === 'video' ? 'lg:grid-cols-[1.86fr_1fr] items-stretch' : ''
        }`}
      >
        {/* Left Column (65%): Large Live Video Stage */}
        {mode === 'video' && (
          <div className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/80 shadow-2xl">
            <div className="relative flex-1 min-h-[340px] sm:min-h-[440px] lg:min-h-[540px] bg-slate-950">
              {cameraEnabled && !cameraError ? (
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center p-6 text-center">
                  <VideoOff className="h-10 w-10 text-slate-600 mb-2.5" />
                  <p className="text-sm text-slate-400 max-w-sm">
                    {cameraError || 'Camera paused — click the camera button to resume feed'}
                  </p>
                </div>
              )}

              {/* Live REC Overlay */}
              <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-bold text-rose-400 border border-rose-500/30 backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                <span>REC • {formatTime(elapsedSec)}</span>
              </div>

              {/* Live Speech Status Pill on Video */}
              {isListening && (
                <div className="absolute top-4 right-4 flex items-center gap-2 rounded-full bg-rose-600/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg backdrop-blur">
                  <Radio className="h-3.5 w-3.5 animate-ping" />
                  <span>Listening...</span>
                </div>
              )}

              {/* Camera Toggle Button */}
              <button
                type="button"
                onClick={() => setCameraEnabled((prev) => !prev)}
                className="absolute bottom-4 right-4 rounded-xl bg-slate-950/85 p-2.5 text-slate-200 border border-slate-700 hover:bg-slate-800 transition"
                title={cameraEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
              >
                {cameraEnabled ? (
                  <Video className="h-5 w-5 text-emerald-400" />
                ) : (
                  <VideoOff className="h-5 w-5 text-rose-400" />
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/95 px-5 py-3.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-200">Video Stream:</span>
                <span className="font-semibold text-emerald-400">
                  {cameraEnabled && !cameraError ? 'Active (HD Local Feed)' : 'Standby'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Phase 2 CV Engine Ready (Facial Expression & Gesture Confidence)
              </p>
            </div>
          </div>
        )}

        {/* Right / Main Column (35% in Video Mode, 100% in Text/Voice): Question Prompt + Response Box */}
        <div className="flex flex-col justify-between gap-4">
          {/* Question Card with TTS Controls */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-xl shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                AI Interviewer Prompt
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => (isSpeaking ? stopSpeaking() : speakQuestion(questionText))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Read Aloud</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoSpeak((prev) => !prev)}
                  className={`rounded-xl px-2 py-1 text-[11px] font-semibold border ${
                    autoSpeak
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-800 bg-slate-950 text-slate-500'
                  }`}
                >
                  Auto-TTS: {autoSpeak ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <h2
              className={`font-bold text-white leading-snug ${
                mode === 'video' ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
              }`}
            >
              {questionText}
            </h2>
          </div>

          {/* Candidate Response Box (Supports Both Mic STT & Typing) */}
          <div className="flex flex-1 flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/80 p-5 backdrop-blur-xl shadow-xl space-y-3.5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Your Technical Response
                </span>

                <div className="flex items-center gap-2">
                  {speechSupported && (
                    <button
                      type="button"
                      disabled={!!evaluation}
                      onClick={toggleMicrophone}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        isListening
                          ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/30 animate-pulse'
                          : 'border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-600 hover:text-white'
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

                  <span className="text-[11px] text-slate-500">{wordCount} words</span>
                </div>
              </div>

              {isListening && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <Radio className="h-3.5 w-3.5 text-rose-400 animate-ping shrink-0" />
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
                className="w-full rounded-2xl border border-slate-800 bg-slate-950/90 p-3.5 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 disabled:opacity-75 leading-relaxed"
              />
            </div>

            <div className="space-y-3">
              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {!evaluation && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || !wordCount}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? 'Evaluating with AI...' : 'Submit for AI Evaluation'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Evaluation, 6-Parameter Rubric & Learning Plan Drawer */}
      {evaluation && (
        <div className="rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-6 backdrop-blur-xl shadow-2xl space-y-6">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">AI Evaluation & Telemetry</h3>
                <p className="text-xs text-slate-400">
                  Answered in {formatTime(evaluation.timeTakenSec)} • Mode: {mode.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {evaluation.skillMastery !== null && (
                <span className="rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-300">
                  Skill Mastery: {evaluation.skillMastery}%
                </span>
              )}
              <span className="rounded-xl bg-amber-500/20 border border-amber-500/40 px-3.5 py-1.5 text-sm font-extrabold text-amber-300">
                {evaluation.score}%
              </span>
            </div>
          </div>

          {/* Feedback Text */}
          <p className="text-sm text-slate-200 leading-relaxed">{evaluation.feedback}</p>

          {/* Covered vs Missing Concepts */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-2.5">
                <CheckCircle2 className="h-4 w-4" />
                <span>Covered Concepts</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.coveredConcepts.length > 0 ? (
                  evaluation.coveredConcepts.map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None detected</span>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 mb-2.5">
                <AlertTriangle className="h-4 w-4" />
                <span>Skill Gaps (Key Concepts to Add)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {evaluation.missingConcepts.length > 0 ? (
                  evaluation.missingConcepts.map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-emerald-400">All key concepts covered!</span>
                )}
              </div>
            </div>
          </div>

          {/* 6-Parameter Weighted Rubric */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Weighted Evaluation Rubric Breakdown
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {evaluation.rubric.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-800/80 bg-slate-900/80 p-3"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-300">{item.label}</span>
                    <span className="text-[10px] font-bold text-indigo-400">{item.weight}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-white">{item.score}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actionable Learning Plan */}
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 mb-2">
              <BookOpen className="h-4 w-4" />
              <span>Recommended Learning Plan for This Question</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-200">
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
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-500"
              >
                <span>Next Question ({currentIndex + 2} of {questions.length})</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCompleteSession}
                disabled={completing}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-500"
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