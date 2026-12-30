import mongoose from 'mongoose';

export const DRIVE_TYPES = ['INTERNSHIP', 'FTE', 'INTERNSHIP_PPO', 'TRAINEE', 'UNKNOWN'];
export const DRIVE_STATUSES = ['OPEN', 'CLOSED', 'COMPLETED'];
export const VERIFICATION_STATUSES = ['VERIFIED', 'NEEDS_REVIEW'];
export const PLACEMENT_RESTRICTIONS = ['NONE', 'UNPLACED_ONLY', 'NO_INTERNSHIP_OFFER', 'UNKNOWN'];

const selectionRoundSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    scheduledAt: { type: Date, default: null },
    mode: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const internshipSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    roles: { type: [String], default: [] },
    driveType: { type: String, enum: DRIVE_TYPES, default: 'INTERNSHIP' },
    description: { type: String, default: '' },
    skillsRequired: { type: [String], default: [] },
    location: { type: String, default: '' },
    workMode: { type: String, default: '' },
    packageOrStipend: { type: String, default: '' },
    duration: { type: String, default: '' },
    bondDetails: {
      period: { type: String, default: '' },
      amount: { type: String, default: '' },
      rawText: { type: String, default: '' },
    },
    eligibility: {
      degrees: { type: [String], default: [] },
      branches: { type: [String], default: [] },
      branchNotes: { type: String, default: '' },
      graduationYears: { type: [Number], default: [] },
      minCgpa: { type: Number, default: null },
      maxActiveBacklogs: { type: Number, default: null },
      placementRestriction: {
        type: String,
        enum: PLACEMENT_RESTRICTIONS,
        default: 'NONE',
      },
      rawText: { type: String, default: '' },
    },
    jdLink: { type: String, default: '' },
    applyLink: { type: String, default: '' },
    source: { type: String, default: 'Catalog' },
    deadline: { type: Date, default: null },
    postedDate: { type: Date, default: Date.now },
    testDate: { type: Date, default: null },
    interviewDate: { type: Date, default: null },
    selectionRounds: { type: [selectionRoundSchema], default: [] },
    emailReference: {
      messageId: { type: String, default: '' },
      subject: { type: String, default: '' },
      sender: { type: String, default: '' },
      receivedAt: { type: Date, default: null },
      rawText: { type: String, default: '' },
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'VERIFIED',
    },
    missingFields: { type: [String], default: [] },
    driveStatus: {
      type: String,
      enum: DRIVE_STATUSES,
      default: 'OPEN',
    },
    embedding: { type: [Number], default: [] },
    // Present when this drive was ingested from an external automation
    // (e.g. a Gmail-label workflow). Used as the primary dedupe key so the same
    // email is never inserted twice, even if title/company text varies slightly.
    sourceMessageId: { type: String },
    ingestedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

internshipSchema.index({ title: 1, company: 1, applyLink: 1 }, { unique: true });
internshipSchema.index({ sourceMessageId: 1 }, { unique: true, sparse: true });

export const Internship = mongoose.model('Internship', internshipSchema);
export default Internship;