import mongoose from 'mongoose';

export const ELIGIBILITY_STATUSES = ['ELIGIBLE', 'NOT_ELIGIBLE', 'NEEDS_VERIFICATION'];
export const CRITERION_STATUSES = ['PASS', 'FAIL', 'UNVERIFIED'];

const criterionReasonSchema = new mongoose.Schema(
  {
    criterion: { type: String, required: true },
    status: { type: String, enum: CRITERION_STATUSES, required: true },
    detail: { type: String, required: true },
  },
  { _id: false }
);

const eligibilityCheckSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', required: true },
    status: { type: String, enum: ELIGIBILITY_STATUSES, required: true },
    reasons: { type: [criterionReasonSchema], default: [] },
    summary: { type: String, default: '' },
    evaluatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

eligibilityCheckSchema.index({ userId: 1, internshipId: 1 }, { unique: true });

export const EligibilityCheck = mongoose.model('EligibilityCheck', eligibilityCheckSchema);
export default EligibilityCheck;
