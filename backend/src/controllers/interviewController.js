import axios from 'axios';
import Question from '../models/Question.js';
import SkillState, { RECENT_WINDOW } from '../models/SkillState.js';
import InterviewSession from '../models/InterviewSession.js';
import Attempt from '../models/Attempt.js';
import { env } from '../config/env.js';
import { generateDynamicQuestions, normalizeDifficulty } from '../services/questionGenerator.js';

const LEARNING_RATE_ALPHA = 0.20;

const computeProficiencyLevel = (score) => {
  if (score < 0.4) return 'weak';
  if (score < 0.65) return 'developing';
  if (score < 0.85) return 'proficient';
  return 'strong';
};

// @desc    Initialize SkillStates, generate dynamic questions via Groq/Gemini, and start session
// @route   POST /api/interviews/start
export const startSession = async (req, res) => {
  try {
    const { targetSkills, difficulty = 3, questionsPerSkill = 3 } = req.body;
    const candidateId = req.user.id;

    if (!Array.isArray(targetSkills) || targetSkills.length === 0) {
      return res.status(400).json({ status: 'error', message: 'targetSkills array is required' });
    }

    const numericDifficulty = normalizeDifficulty(difficulty);
    const countPerSkill = Math.min(10, Math.max(1, Number(questionsPerSkill) || 3));
    const normalizedSkills = [...new Set(targetSkills.map((s) => String(s).trim().toLowerCase()).filter(Boolean))];

    let collectedQuestions = [];

    for (const skill of normalizedSkills) {
      // 1. Ensure persistent SkillState exists (Baseline: mastery = 0.5, confidence = 0)
      await SkillState.findOneAndUpdate(
        { candidate: candidateId, skill },
        {
          $setOnInsert: {
            candidate: candidateId,
            skill,
            mastery: 0.5,
            confidence: 0,
            recentPerformance: [],
            level: 'developing',
            attemptsCount: 0,
          },
        },
        { upsert: true, new: true }
      );

      // 2. Fetch recent questions for this skill to avoid duplicate generation
      const recentDocs = await Question.find({ skill })
        .sort({ createdAt: -1 })
        .limit(15)
        .select('text');
      const previousQuestions = recentDocs.map((d) => d.text);

      // 3. Dynamically generate fresh questions via Groq/Gemini at selected difficulty
      const generatedPayloads = await generateDynamicQuestions({
        skill,
        difficulty: numericDifficulty,
        count: countPerSkill,
        previousQuestions,
        createdBy: candidateId,
      });

      // 4. Save to MongoDB so each question has an _id and private idealAnswer for evaluation
      const savedQuestions = await Question.insertMany(generatedPayloads);
      collectedQuestions = collectedQuestions.concat(savedQuestions);
    }

    const session = await InterviewSession.create({
      candidate: candidateId,
      status: 'active',
      targetSkills: normalizedSkills,
      maxQuestions: collectedQuestions.length,
      questionsAsked: collectedQuestions.map((q) => q._id),
    });

    // Omit idealAnswer and keywords so answers are never leaked to the browser
    const sanitizedQuestions = collectedQuestions.map((q) => ({
      _id: q._id,
      text: q.text,
      skill: q.skill,
      subtopic: q.subtopic,
      difficulty: q.difficulty,
      type: q.type,
    }));

    return res.status(201).json({
      sessionId: session._id,
      status: session.status,
      difficulty: numericDifficulty,
      targetSkills: session.targetSkills,
      questions: sanitizedQuestions,
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to start interview session',
      detail: error.message,
    });
  }
};

// @desc    Evaluate candidate answer and update SkillState
// @route   POST /api/interviews/evaluate
export const submitEvaluation = async (req, res) => {
  try {
    const {
      sessionId,
      questionId,
      answerText,
      candidateAnswer,
      timeTakenSec = 0,
      responseTimeSeconds,
      speechWpm = 0,
      eyeContactRatio = 0,
    } = req.body;

    const finalAnswer = (answerText ?? candidateAnswer ?? '').trim();
    const finalTimeSec = Number(timeTakenSec || responseTimeSeconds || 0);
    const candidateId = req.user.id;

    if (!sessionId || !questionId || !finalAnswer) {
      return res.status(400).json({
        status: 'error',
        message: 'sessionId, questionId, and answerText are required',
      });
    }

    const session = await InterviewSession.findOne({ _id: sessionId, candidate: candidateId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Interview session not found' });
    }

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({ status: 'error', message: 'Question not found' });
    }

    let similarityScore = 0;
    let compositeScore = 0;
    let matchedConcepts = [];
    let missingConcepts = [];
    let feedback = '';

    if (env.devMockAi) {
      const answerLower = finalAnswer.toLowerCase();
      matchedConcepts = question.keywords.filter((k) => answerLower.includes(k.toLowerCase()));
      missingConcepts = question.keywords.filter((k) => !answerLower.includes(k.toLowerCase()));

      const keywordRatio =
        question.keywords.length > 0 ? matchedConcepts.length / question.keywords.length : 0.75;
      similarityScore = Number(Math.min(0.95, Math.max(0.35, 0.45 + 0.50 * keywordRatio)).toFixed(4));

      const normalizedWpm = speechWpm > 0 ? Math.min(1.0, Number(speechWpm) / 140) : 0.75;
      const normalizedEcr = eyeContactRatio > 0 ? Math.min(1.0, Number(eyeContactRatio)) : 0.80;

      compositeScore = Number(
        (0.70 * similarityScore + 0.15 * normalizedWpm + 0.15 * normalizedEcr).toFixed(4)
      );

      feedback =
        missingConcepts.length === 0
          ? 'Strong conceptual coverage across all expected keywords.'
          : `Solid response. To strengthen your answer, address: ${missingConcepts.join(', ')}.`;
    } else {
      const { data } = await axios.post(
        `${env.aiServiceUrl}/evaluate`,
        {
          candidate_answer: finalAnswer,
          expected_rubric: question.idealAnswer,
          key_concepts: question.keywords,
          speech_wpm: Number(speechWpm),
          eye_contact_ratio: Number(eyeContactRatio),
        },
        { timeout: 15000 }
      );

      similarityScore = Number(data.semantic_score ?? 0);
      compositeScore = Number(data.composite_score ?? similarityScore);
      matchedConcepts = data.matched_concepts || [];
      missingConcepts = data.missing_concepts || [];
      feedback = data.ai_feedback || '';
    }

    const predictedLevel = computeProficiencyLevel(compositeScore);

    // 1. Save Attempt document
    const attempt = await Attempt.create({
      candidate: candidateId,
      session: sessionId,
      question: questionId,
      skill: question.skill,
      answerText: finalAnswer,
      timeTakenSec: finalTimeSec,
      similarityScore,
      score: compositeScore,
      features: {
        speechWpm: Number(speechWpm),
        eyeContactRatio: Number(eyeContactRatio),
        matchedConcepts,
        missingConcepts,
      },
      predictedLevel,
      feedback,
      evaluationStatus: 'evaluated',
    });

    // 2. Attach Attempt to InterviewSession
    await InterviewSession.findByIdAndUpdate(sessionId, {
      $addToSet: { attempts: attempt._id, questionsAsked: question._id },
    });

    // 3. Update Question stats
    const prevAsked = question.stats?.timesAsked || 0;
    const prevAvg = question.stats?.avgScore || 0;
    const newAsked = prevAsked + 1;
    const newAvg = Number(((prevAvg * prevAsked + compositeScore) / newAsked).toFixed(4));
    await Question.findByIdAndUpdate(questionId, {
      $set: { 'stats.timesAsked': newAsked, 'stats.avgScore': newAvg },
    });

    // 4. Update Persistent SkillState (EMA Mastery + Confidence + Rolling Window)
    const existingSkill = await SkillState.findOne({ candidate: candidateId, skill: question.skill });
    const oldMastery = existingSkill ? existingSkill.mastery : 0.5;
    const oldConfidence = existingSkill ? existingSkill.confidence : 0;
    const oldRecent = existingSkill ? existingSkill.recentPerformance : [];
    const oldAttempts = existingSkill ? existingSkill.attemptsCount : 0;

    const rawNewMastery = oldMastery + LEARNING_RATE_ALPHA * (compositeScore - oldMastery);
    const updatedMastery = Number(Math.min(1.0, Math.max(0.0, rawNewMastery)).toFixed(4));
    const updatedConfidence = Number(Math.min(1.0, oldConfidence + 0.10).toFixed(4));
    const updatedRecent = [...oldRecent, compositeScore].slice(-RECENT_WINDOW);
    const updatedLevel = computeProficiencyLevel(updatedMastery);

    const updatedSkillState = await SkillState.findOneAndUpdate(
      { candidate: candidateId, skill: question.skill },
      {
        $set: {
          mastery: updatedMastery,
          confidence: updatedConfidence,
          recentPerformance: updatedRecent,
          level: updatedLevel,
          attemptsCount: oldAttempts + 1,
          lastPracticedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      attemptId: attempt._id,
      skill: question.skill,
      evaluation: {
        similarityScore: attempt.similarityScore,
        score: attempt.score,
        predictedLevel: attempt.predictedLevel,
        matchedConcepts,
        missingConcepts,
        feedback: attempt.feedback,
      },
      skillState: {
        skill: updatedSkillState.skill,
        previousMastery: oldMastery,
        mastery: updatedSkillState.mastery,
        confidence: updatedSkillState.confidence,
        level: updatedSkillState.level,
        attemptsCount: updatedSkillState.attemptsCount,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Answer evaluation failed',
      detail: error.message,
    });
  }
};

// @desc    Complete an interview session and populate summary metrics
// @route   POST /api/interviews/:sessionId/complete
export const completeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const candidateId = req.user.id;

    const session = await InterviewSession.findOne({ _id: sessionId, candidate: candidateId });
    if (!session) {
      return res.status(404).json({ status: 'error', message: 'Interview session not found' });
    }

    const attempts = await Attempt.find({ session: sessionId, candidate: candidateId });

    let avgScore = 0;
    let strongestSkill = '';
    let weakestSkill = '';

    if (attempts.length > 0) {
      avgScore = Number(
        (attempts.reduce((sum, item) => sum + (item.score || 0), 0) / attempts.length).toFixed(4)
      );

      const skillTotals = {};
      for (const att of attempts) {
        if (!skillTotals[att.skill]) {
          skillTotals[att.skill] = { total: 0, count: 0 };
        }
        skillTotals[att.skill].total += att.score || 0;
        skillTotals[att.skill].count += 1;
      }

      const rankedSkills = Object.entries(skillTotals)
        .map(([skill, data]) => ({ skill, avg: data.total / data.count }))
        .sort((a, b) => b.avg - a.avg);

      strongestSkill = rankedSkills[0]?.skill || '';
      weakestSkill = rankedSkills[rankedSkills.length - 1]?.skill || '';
    }

    session.status = 'completed';
    session.endedAt = new Date();
    session.summary = { avgScore, strongestSkill, weakestSkill };
    await session.save();

    return res.status(200).json({
      sessionId: session._id,
      status: session.status,
      endedAt: session.endedAt,
      totalQuestionsAnswered: attempts.length,
      summary: session.summary,
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to complete session',
      detail: error.message,
    });
  }
};