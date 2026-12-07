import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      maxlength: 1000,
    },
    skill: {
      type: String,
      required: [true, 'Skill is required'],
      trim: true,
      lowercase: true,
      index: true,
    },
    subtopic: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'general',
    },
    difficulty: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 3,
    },
    type: {
      type: String,
      enum: ['conceptual', 'coding', 'behavioral', 'system_design'],
      default: 'conceptual',
    },
    idealAnswer: {
      type: String,
      required: [true, 'An ideal answer is required for semantic scoring'],
      trim: true,
      maxlength: 4000,
    },
    keywords: {
      type: [String],
      default: [],
    },
    priority: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    stats: {
      timesAsked: { type: Number, default: 0 },
      avgScore: { type: Number, default: 0 },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
    },
  },
  { timestamps: true }
);

questionSchema.index({ skill: 1, difficulty: 1, isActive: 1 });

const Question = mongoose.model('Question', questionSchema);
export default Question;