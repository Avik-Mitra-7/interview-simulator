import mongoose from 'mongoose';

const interviewSessionSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'abandoned'],
      default: 'active',
    },
    interviewMode: {
      type: String,
      enum: ['text', 'voice', 'video'],
      default: 'text',
    },
    // skills the candidate chose to focus on; empty means all skills
    targetSkills: {
      type: [String],
      default: [],
    },
    maxQuestions: {
      type: Number,
      min: 1,
      max: 50,
      default: 10,
    },
    questionsAsked: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
      },
    ],
    attempts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Attempt',
      },
    ],
    summary: {
      avgScore: { type: Number, default: 0 },
      strongestSkill: { type: String, default: '' },
      weakestSkill: { type: String, default: '' },
      skillGaps: { type: [String], default: [] },
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

interviewSessionSchema.index({ candidate: 1, status: 1, createdAt: -1 });

const InterviewSession = mongoose.model('InterviewSession', interviewSessionSchema);
export default InterviewSession;