import mongoose from 'mongoose';

export const RECENT_WINDOW = 10;

const skillStateSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: true,
      index: true,
    },
    skill: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    // 0 to 1: long-run estimate of how well the candidate knows this skill
    mastery: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5,
    },
    // 0 to 1: how much evidence backs the mastery estimate
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    // last N attempt scores (0 to 1), oldest first
    recentPerformance: {
      type: [Number],
      default: [],
      validate: {
        validator: (arr) => arr.length <= RECENT_WINDOW,
        message: `recentPerformance can hold at most ${RECENT_WINDOW} scores`,
      },
    },
    level: {
      type: String,
      enum: ['weak', 'developing', 'proficient', 'strong'],
      default: 'developing',
    },
    attemptsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastPracticedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

skillStateSchema.index({ candidate: 1, skill: 1 }, { unique: true });

const SkillState = mongoose.model('SkillState', skillStateSchema);
export default SkillState;