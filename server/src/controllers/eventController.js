import { EVENT_STATUSES, EVENT_TYPES } from '../models/PlacementEvent.js';
import { create, deleteById, getAll, getById, updateById } from '../services/repository.js';
import { getPlacementDrives } from '../services/driveQuery.js';
import { parsePlacementDate } from '../services/placementEmailParser.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

function deriveDriveEvents(drives = [], customEvents = []) {
  const existingKeys = new Set(
    customEvents.map((e) => `${String(e.internshipId || '')}::${e.eventType}`)
  );
  const derived = [];

  for (const drive of drives) {
    const idStr = String(drive._id);
    if (drive.deadline && !existingKeys.has(`${idStr}::DEADLINE`)) {
      derived.push({
        _id: `drive-deadline-${idStr}`,
        internshipId: drive._id,
        title: `Registration Deadline: ${drive.title}`,
        company: drive.company,
        eventType: 'DEADLINE',
        scheduledAt: drive.deadline,
        locationOrLink: drive.applyLink || '',
        status: new Date(drive.deadline).getTime() < Date.now() ? 'COMPLETED' : 'UPCOMING',
        derivedFromDrive: true,
        notes: drive.packageOrStipend ? `Package: ${drive.packageOrStipend}` : '',
      });
    }
    if (drive.testDate && !existingKeys.has(`${idStr}::ASSESSMENT`)) {
      derived.push({
        _id: `drive-test-${idStr}`,
        internshipId: drive._id,
        title: `Assessment: ${drive.title}`,
        company: drive.company,
        eventType: 'ASSESSMENT',
        scheduledAt: drive.testDate,
        locationOrLink: '',
        status: new Date(drive.testDate).getTime() < Date.now() ? 'COMPLETED' : 'UPCOMING',
        derivedFromDrive: true,
        notes: '',
      });
    }
    if (drive.interviewDate && !existingKeys.has(`${idStr}::TECH_INTERVIEW`)) {
      derived.push({
        _id: `drive-interview-${idStr}`,
        internshipId: drive._id,
        title: `Interview: ${drive.title}`,
        company: drive.company,
        eventType: 'TECH_INTERVIEW',
        scheduledAt: drive.interviewDate,
        locationOrLink: '',
        status: new Date(drive.interviewDate).getTime() < Date.now() ? 'COMPLETED' : 'UPCOMING',
        derivedFromDrive: true,
        notes: '',
      });
    }
  }
  return derived;
}

export const listEvents = asyncHandler(async (req, res) => {
  const [customEvents, drives] = await Promise.all([
    getAll('placementEvents', { userId: req.userId }, { scheduledAt: 1 }),
    getPlacementDrives({ postedDate: -1 }),
  ]);

  const driveDerived = deriveDriveEvents(drives, customEvents);
  const events = [...customEvents, ...driveDerived].sort(
    (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
  );

  res.json({ events });
});

export const createEvent = asyncHandler(async (req, res) => {
  const {
    internshipId = null,
    applicationId = null,
    title,
    company = '',
    eventType = 'DEADLINE',
    scheduledAt,
    locationOrLink = '',
    notes = '',
  } = req.body || {};

  if (!title || !scheduledAt) {
    throw httpError(400, 'Event title and scheduledAt date are required');
  }
  if (!EVENT_TYPES.includes(eventType)) {
    throw httpError(400, 'Invalid placement event type');
  }

  const parsedDate = parsePlacementDate(scheduledAt);
  if (!parsedDate) {
    throw httpError(400, 'Invalid scheduledAt date');
  }

  let resolvedCompany = String(company || '').trim();
  if (internshipId && !resolvedCompany) {
    const drive = await getById('internships', internshipId);
    if (drive) resolvedCompany = drive.company;
  }

  const event = await create('placementEvents', {
    userId: req.userId,
    internshipId: internshipId || null,
    applicationId: applicationId || null,
    title: String(title).trim(),
    company: resolvedCompany,
    eventType,
    scheduledAt: parsedDate,
    locationOrLink: String(locationOrLink || '').trim(),
    status: 'UPCOMING',
    reminderSent: false,
    notes: String(notes || '').trim(),
  });

  await create('notifications', {
    userId: req.userId,
    title: 'Placement event scheduled',
    message: `${event.title}${event.company ? ` (${event.company})` : ''} scheduled for ${parsedDate.toLocaleDateString()}.`,
  });

  res.status(201).json({ event });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await getById('placementEvents', req.params.id);
  if (!event || String(event.userId) !== String(req.userId)) {
    throw httpError(404, 'Placement event not found');
  }

  const { title, company, eventType, scheduledAt, locationOrLink, status, notes } = req.body || {};
  const updates = {};
  if (typeof title === 'string' && title.trim()) updates.title = title.trim();
  if (typeof company === 'string') updates.company = company.trim();
  if (eventType) {
    if (!EVENT_TYPES.includes(eventType)) throw httpError(400, 'Invalid event type');
    updates.eventType = eventType;
  }
  if (scheduledAt !== undefined) {
    const parsed = parsePlacementDate(scheduledAt);
    if (!parsed) throw httpError(400, 'Invalid scheduledAt date');
    updates.scheduledAt = parsed;
  }
  if (typeof locationOrLink === 'string') updates.locationOrLink = locationOrLink.trim();
  if (status) {
    if (!EVENT_STATUSES.includes(status)) throw httpError(400, 'Invalid event status');
    updates.status = status;
  }
  if (typeof notes === 'string') updates.notes = notes;

  const updated = await updateById('placementEvents', event._id, updates);
  res.json({ event: updated });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const event = await getById('placementEvents', req.params.id);
  if (!event || String(event.userId) !== String(req.userId)) {
    throw httpError(404, 'Placement event not found');
  }
  await deleteById('placementEvents', event._id);
  res.json({ success: true, id: event._id });
});

export const syncDriveEvents = asyncHandler(async (req, res) => {
  const [drives, existing] = await Promise.all([
    getPlacementDrives({ postedDate: -1 }),
    getAll('placementEvents', { userId: req.userId }),
  ]);

  const derived = deriveDriveEvents(drives, existing).filter(
    (e) => new Date(e.scheduledAt).getTime() >= Date.now()
  );

  const created = [];
  for (const item of derived) {
    const saved = await create('placementEvents', {
      userId: req.userId,
      internshipId: item.internshipId,
      title: item.title,
      company: item.company,
      eventType: item.eventType,
      scheduledAt: item.scheduledAt,
      locationOrLink: item.locationOrLink,
      status: 'UPCOMING',
      reminderSent: false,
      notes: item.notes,
    });
    created.push(saved);
  }

  res.json({ syncedCount: created.length, events: created });
});

export default { listEvents, createEvent, updateEvent, deleteEvent, syncDriveEvents };
