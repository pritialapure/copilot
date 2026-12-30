import mongoose from 'mongoose';

export const PLACEMENT_APPLICATION_STATUSES = [
  'ELIGIBLE',
  'TO_APPLY',
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'SELECTED',
  'REJECTED',
];

export const LEGACY_STATUS_MAP = {
  SAVED: 'ELIGIBLE',
  PREPARING: 'TO_APPLY',
  OFFER: 'SELECTED',
};

export const APPLICATION_STATUSES = [
  ...PLACEMENT_APPLICATION_STATUSES,
  'SAVED',
  'PREPARING',
  'OFFER',
];

const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', required: true },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'TO_APPLY',
    },
    currentRound: { type: String, default: '' },
    appliedAt: { type: Date },
    nextActionDate: { type: Date },
    notes: { type: String, default: '' },
    resultNotes: { type: String, default: '' },
    tailoredResumeId: { type: String, default: '' },
    preparedAnswers: { type: [mongoose.Schema.Types.Mixed], default: [] },
    reviewedBeforeApply: { type: Boolean, default: false },
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, internshipId: 1 }, { unique: true });

export const Application = mongoose.model('Application', applicationSchema);
export default Application;
