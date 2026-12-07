import SkillState from '../models/SkillState.js';
import InterviewSession from '../models/InterviewSession.js';
import Attempt from '../models/Attempt.js';

// @desc    Get Skill mastery and confidence arrays for Chart.js Radar visualization
// @route   GET /api/analytics/radar
export const getSkillRadarData = async (req, res) => {
  try {
    const skills = await SkillState.find({ candidate: req.user.id }).sort({ skill: 1 });

    return res.status(200).json({
      labels: skills.map((s) => s.skill),
      masteryScores: skills.map((s) => s.mastery),
      confidenceFactors: skills.map((s) => s.confidence),
      skills,
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch radar analytics',
      detail: error.message,
    });
  }
};

// @desc    Get recent sessions and populated attempt evaluations
// @route   GET /api/analytics/history
export const getAttemptHistory = async (req, res) => {
  try {
    const candidateId = req.user.id;

    const sessions = await InterviewSession.find({ candidate: candidateId })
      .sort({ startedAt: -1 })
      .limit(10);

    const recentAttempts = await Attempt.find({ candidate: candidateId })
      .populate('question', 'skill subtopic difficulty type text')
      .sort({ createdAt: -1 })
      .limit(25);

    return res.status(200).json({
      totalSessions: sessions.length,
      sessions,
      recentAttempts,
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch attempt history',
      detail: error.message,
    });
  }
};