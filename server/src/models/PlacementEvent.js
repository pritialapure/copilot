import mongoose from 'mongoose';

export const EVENT_TYPES = [
  'DEADLINE',
  'PPT',
  'ASSESSMENT',
  'TECH_INTERVIEW',
  'HR_INTERVIEW',
  'ROUND',
  'RESULT',
];

export const EVENT_STATUSES = ['UPCOMING', 'COMPLETED', 'CANCELLED'];

const placementEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', default: null },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', default: null },
    title: { type: String, required: true, trim: true },
    company: { type: String, default: '', trim: true },
    eventType: { type: String, enum: EVENT_TYPES, default: 'DEADLINE' },
    scheduledAt: { type: Date, required: true },
    locationOrLink: { type: String, default: '', trim: true },
    status: { type: String, enum: EVENT_STATUSES, default: 'UPCOMING' },
    reminderSent: { type: Boolean, default: false },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

placementEventSchema.index({ userId: 1, scheduledAt: 1 });

export const PlacementEvent = mongoose.model('PlacementEvent', placementEventSchema);
export default PlacementEvent;
