import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
      index: true,
    },
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InterviewSession',
      required: true,
      index: true,
    },
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    skill: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    interviewMode: {
      type: String,
      enum: ['text', 'voice', 'video'],
      default: 'text',
    },
    answerText: {
      type: String,
      required: [true, 'Answer text is required'],
      trim: true,
      maxlength: 8000,
    },
    timeTakenSec: {
      type: Number,
      min: 0,
      default: 0,
    },
    // filled after the AI service responds
    similarityScore: {
      type: Number,
      min: 0,
      max: 1,
    },
    // final 0 to 1 score used to update SkillState
    score: {
      type: Number,
      min: 0,
      max: 1,
    },
    features: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rubric: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    learningPlan: {
      type: [String],
      default: [],
    },
    predictedLevel: {
      type: String,
      enum: ['weak', 'developing', 'proficient', 'strong'],
    },
    feedback: {
      type: String,
      default: '',
    },
    evaluationStatus: {
      type: String,
      enum: ['pending', 'evaluated', 'failed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

attemptSchema.index({ candidate: 1, question: 1 });
attemptSchema.index({ candidate: 1, skill: 1, createdAt: -1 });

const Attempt = mongoose.model('Attempt', attemptSchema);
export default Attempt;