import mongoose from 'mongoose';

export const PLACEMENT_STATUSES = ['UNPLACED', 'INTERNSHIP_OFFER', 'PLACED_FTE'];

const resumeDocumentSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    label: { type: String, default: 'Primary Resume' },
    fileName: { type: String, default: '' },
    resumeText: { type: String, default: '' },
    skills: { type: [String], default: [] },
    summary: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const profileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    fullName: { type: String, default: '', trim: true },
    prn: { type: String, default: '', trim: true },
    collegeEmail: { type: String, default: '', trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    collegeName: { type: String, default: '', trim: true },
    dateOfBirth: { type: String, default: '', trim: true },
    gender: { type: String, default: '', trim: true },
    degree: { type: String, default: '', trim: true },
    branch: { type: String, default: '', trim: true },
    graduationYear: { type: Number, default: null },
    cgpa: { type: Number, default: null, min: 0, max: 10 },
    tenthPercent: { type: Number, default: null, min: 0, max: 100 },
    twelfthPercent: { type: Number, default: null, min: 0, max: 100 },
    diplomaPercent: { type: Number, default: null, min: 0, max: 100 },
    aggregatePercent: { type: Number, default: null, min: 0, max: 100 },
    activeBacklogs: { type: Number, default: null, min: 0 },
    totalBacklogs: { type: Number, default: null, min: 0 },
    placementStatus: {
      type: String,
      enum: PLACEMENT_STATUSES,
      default: 'UNPLACED',
    },
    skills: { type: [String], default: [] },
    technicalAchievements: { type: [String], default: [] },
    personalAchievements: { type: [String], default: [] },
    certifications: { type: [String], default: [] },
    projects: { type: [mongoose.Schema.Types.Mixed], default: [] },
    internships: { type: [mongoose.Schema.Types.Mixed], default: [] },
    experience: { type: [String], default: [] },
    education: { type: [String], default: [] },
    links: {
      github: { type: String, default: '', trim: true },
      leetcode: { type: String, default: '', trim: true },
      hackerrank: { type: String, default: '', trim: true },
      linkedin: { type: String, default: '', trim: true },
      portfolio: { type: String, default: '', trim: true },
    },
    codingStats: {
      leetcodeSolvedCount: { type: Number, default: null, min: 0 },
      codechefRating: { type: Number, default: null, min: 0, max: 7 },
      codechefUrl: { type: String, default: '', trim: true },
      hackerrankStars: { type: Number, default: null, min: 0, max: 5 },
      hackerearthRating: { type: Number, default: null, min: 0, max: 5 },
      hackerearthUrl: { type: String, default: '', trim: true },
      cocubesScore: { type: Number, default: null, min: 0, max: 800 },
    },
    resumes: { type: [resumeDocumentSchema], default: [] },
    preferences: {
      roles: { type: [String], default: [] },
      location: { type: String, default: '' },
      workMode: { type: String, default: '' },
      stipendRange: { type: String, default: '' },
    },
    resumeText: { type: String, default: '' },
    embedding: { type: [Number], default: [] },
  },
  { timestamps: true }
);

export const Profile = mongoose.model('Profile', profileSchema);
export default Profile;
