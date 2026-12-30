import mongoose from 'mongoose';

const resumeVersionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', required: true },
    baseResumeId: { type: String, default: '' },
    baseResumeLabel: { type: String, default: 'Active Resume' },
    versionNumber: { type: Number, default: 1 },
    jdUsed: { type: String, default: '' },
    content: { type: String, default: '' },
    changeSummary: { type: [String], default: [] },
    suggestions: { type: [String], default: [] },
    relevantProjects: { type: [String], default: [] },
    relevantExperience: { type: [String], default: [] },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    goodToHaveMissing: { type: [String], default: [] },
    approved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const ResumeVersion = mongoose.model('ResumeVersion', resumeVersionSchema);
export default ResumeVersion;
