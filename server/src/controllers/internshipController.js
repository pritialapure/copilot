import { getAll, getById, getOne, updateById, upsert } from '../services/repository.js';
import { getPlacementDrives, isEmailPlacementDrive } from '../services/driveQuery.js';
import { syncInternshipsForProfile } from '../services/pipelineService.js';
import { evaluateDriveEligibility } from '../services/eligibilityService.js';
import { env } from '../config/env.js';
import { withProfileDefaults } from './profileController.js';
import {
  computeMissingFields,
  normalizeBranchTokens,
  normalizeDegrees,
  parsePlacementDate,
  parsePlacementEmailWithAI,
} from '../services/placementEmailParser.js';
import { DRIVE_STATUSES, DRIVE_TYPES, PLACEMENT_RESTRICTIONS } from '../models/Internship.js';
import { httpError } from '../utils/httpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function withDriveDefaults(drive) {
  if (!drive) return drive;
  return {
    roles: drive.roles?.length ? drive.roles : drive.title ? [drive.title] : [],
    driveType: drive.driveType || 'INTERNSHIP',
    workMode: drive.workMode || '',
    packageOrStipend: drive.packageOrStipend || '',
    duration: drive.duration || '',
    jdLink: drive.jdLink || '',
    applyLink: drive.applyLink || '',
    testDate: drive.testDate || null,
    interviewDate: drive.interviewDate || null,
    selectionRounds: Array.isArray(drive.selectionRounds) ? drive.selectionRounds : [],
    verificationStatus: drive.verificationStatus || 'VERIFIED',
    missingFields: Array.isArray(drive.missingFields) ? drive.missingFields : [],
    driveStatus: drive.driveStatus || 'OPEN',
    ...drive,
    bondDetails: {
      period: '',
      amount: '',
      rawText: '',
      ...(drive.bondDetails || {}),
    },
    eligibility: {
      degrees: [],
      branches: [],
      branchNotes: '',
      graduationYears: [],
      minCgpa: null,
      maxActiveBacklogs: null,
      placementRestriction: 'NONE',
      rawText: '',
      ...(drive.eligibility || {}),
    },
    emailReference: {
      messageId: '',
      subject: '',
      sender: '',
      receivedAt: null,
      rawText: '',
      ...(drive.emailReference || {}),
    },
  };
}

export const getInternships = asyncHandler(async (req, res) => {
  const [internships, matches, applications, rawProfile] = await Promise.all([
    getPlacementDrives({ postedDate: -1 }),
    getAll('matches', { userId: req.userId }),
    getAll('applications', { userId: req.userId }),
    getOne('profiles', { userId: req.userId }),
  ]);

  const profile = withProfileDefaults(rawProfile || {});
  const matchMap = new Map(matches.map((m) => [String(m.internshipId), m]));
  const appMap = new Map(applications.map((a) => [String(a.internshipId), a]));

  const enriched = internships.map((item) => {
    const drive = withDriveDefaults(item);
    return {
      ...drive,
      match: matchMap.get(String(item._id)) || null,
      application: appMap.get(String(item._id)) || null,
      eligibilityCheck: evaluateDriveEligibility(profile, drive),
    };
  });

  res.json({ internships: enriched, drives: enriched });
});

export const getInternshipById = asyncHandler(async (req, res) => {
  const raw = await getById('internships', req.params.id);
  if (!raw) {
    throw httpError(404, 'Placement drive not found');
  }

  const [match, application, rawProfile] = await Promise.all([
    getOne('matches', { userId: req.userId, internshipId: raw._id }),
    getOne('applications', { userId: req.userId, internshipId: raw._id }),
    getOne('profiles', { userId: req.userId }),
  ]);

  const profile = withProfileDefaults(rawProfile || {});
  const withDefaults = withDriveDefaults(raw);
  const drive = {
    ...withDefaults,
    match: match || null,
    application: application || null,
    eligibilityCheck: evaluateDriveEligibility(profile, withDefaults),
  };

  res.json({ internship: drive, drive });
});

export const parsePlacementEmail = asyncHandler(async (req, res) => {
  const { subject = '', body = '', sender = '', receivedAt = null, save = true } = req.body || {};
  if (!String(subject).trim() && !String(body).trim()) {
    throw httpError(400, 'Please provide email subject or body text to parse');
  }

  const parsed = await parsePlacementEmailWithAI({ subject, body, sender, receivedAt });
  if (!parsed.company && !parsed.title) {
    throw httpError(422, 'Could not identify company or role from this email');
  }

  const driveData = {
    ...parsed,
    company: parsed.company || 'Unknown Company',
    title: parsed.title || 'Placement Opportunity',
    postedDate: parsed.emailReference?.receivedAt || new Date(),
    ingestedAt: new Date(),
  };
  driveData.missingFields = computeMissingFields(driveData);
  driveData.verificationStatus = 'NEEDS_REVIEW';
  driveData.driveStatus = 'OPEN';

  if (!save) {
    return res.json({ parsed: driveData });
  }

  const filter = {
    title: driveData.title,
    company: driveData.company,
    applyLink: driveData.applyLink,
  };
  const saved = await upsert('internships', filter, driveData, driveData);
  res.status(201).json({ drive: withDriveDefaults(saved), internship: withDriveDefaults(saved) });
});

export const verifyDrive = asyncHandler(async (req, res) => {
  const existing = await getById('internships', req.params.id);
  if (!existing) {
    throw httpError(404, 'Placement drive not found');
  }

  const current = withDriveDefaults(existing);
  const body = req.body || {};

  const updates = {};
  if (body.title !== undefined) updates.title = String(body.title || '').trim() || current.title;
  if (body.company !== undefined) updates.company = String(body.company || '').trim() || current.company;
  if (body.roles !== undefined) {
    updates.roles = Array.isArray(body.roles)
      ? body.roles.map((r) => String(r || '').trim()).filter(Boolean)
      : String(body.roles || '').split(',').map((r) => r.trim()).filter(Boolean);
  }
  if (body.driveType !== undefined && DRIVE_TYPES.includes(body.driveType)) {
    updates.driveType = body.driveType;
  }
  if (body.driveStatus !== undefined && DRIVE_STATUSES.includes(body.driveStatus)) {
    updates.driveStatus = body.driveStatus;
  }
  if (body.location !== undefined) updates.location = String(body.location || '').trim();
  if (body.workMode !== undefined) updates.workMode = String(body.workMode || '').trim();
  if (body.packageOrStipend !== undefined) updates.packageOrStipend = String(body.packageOrStipend || '').trim();
  if (body.duration !== undefined) updates.duration = String(body.duration || '').trim();
  if (body.description !== undefined) updates.description = String(body.description || '').trim();
  if (body.applyLink !== undefined) updates.applyLink = String(body.applyLink || '').trim();
  if (body.jdLink !== undefined) updates.jdLink = String(body.jdLink || '').trim();
  if (body.deadline !== undefined) updates.deadline = body.deadline ? parsePlacementDate(body.deadline) : null;
  if (body.testDate !== undefined) updates.testDate = body.testDate ? parsePlacementDate(body.testDate) : null;
  if (body.interviewDate !== undefined) updates.interviewDate = body.interviewDate ? parsePlacementDate(body.interviewDate) : null;

  if (body.bondDetails && typeof body.bondDetails === 'object') {
    updates.bondDetails = {
      ...current.bondDetails,
      period: body.bondDetails.period !== undefined ? String(body.bondDetails.period || '').trim() : current.bondDetails.period,
      amount: body.bondDetails.amount !== undefined ? String(body.bondDetails.amount || '').trim() : current.bondDetails.amount,
      rawText: body.bondDetails.rawText !== undefined ? String(body.bondDetails.rawText || '').trim() : current.bondDetails.rawText,
    };
  }

  if (body.eligibility && typeof body.eligibility === 'object') {
    const elig = body.eligibility;
    updates.eligibility = {
      ...current.eligibility,
      degrees: elig.degrees !== undefined
        ? (Array.isArray(elig.degrees) ? elig.degrees : normalizeDegrees(String(elig.degrees || '')))
        : current.eligibility.degrees,
      branches: elig.branches !== undefined
        ? (Array.isArray(elig.branches)
            ? elig.branches.map((b) => String(b || '').trim()).filter(Boolean)
            : normalizeBranchTokens(String(elig.branches || '')))
        : current.eligibility.branches,
      branchNotes: elig.branchNotes !== undefined ? String(elig.branchNotes || '').trim() : current.eligibility.branchNotes,
      graduationYears: elig.graduationYears !== undefined
        ? (Array.isArray(elig.graduationYears)
            ? elig.graduationYears.map(Number).filter(Number.isFinite)
            : String(elig.graduationYears || '').split(',').map((y) => Number(y.trim())).filter(Number.isFinite))
        : current.eligibility.graduationYears,
      minCgpa: elig.minCgpa === '' || elig.minCgpa === null
        ? null
        : elig.minCgpa !== undefined
          ? Number(elig.minCgpa)
          : current.eligibility.minCgpa,
      maxActiveBacklogs: elig.maxActiveBacklogs === '' || elig.maxActiveBacklogs === null
        ? null
        : elig.maxActiveBacklogs !== undefined
          ? Number(elig.maxActiveBacklogs)
          : current.eligibility.maxActiveBacklogs,
      placementRestriction: elig.placementRestriction && PLACEMENT_RESTRICTIONS.includes(elig.placementRestriction)
        ? elig.placementRestriction
        : current.eligibility.placementRestriction,
    };
  }

  if (Array.isArray(body.selectionRounds)) {
    updates.selectionRounds = body.selectionRounds
      .map((r) =>
        typeof r === 'string'
          ? { name: r.trim(), scheduledAt: null, mode: '', notes: '' }
          : {
              name: String(r.name || '').trim(),
              scheduledAt: parsePlacementDate(r.scheduledAt),
              mode: String(r.mode || '').trim(),
              notes: String(r.notes || '').trim(),
            }
      )
      .filter((r) => r.name);
  }

  const merged = withDriveDefaults({ ...current, ...updates });
  updates.missingFields = computeMissingFields(merged);
  updates.verificationStatus = body.verificationStatus || 'VERIFIED';

  const saved = await updateById('internships', existing._id, updates);
  res.json({ drive: withDriveDefaults(saved), internship: withDriveDefaults(saved) });
});

export const syncInternships = asyncHandler(async (req, res) => {
  const profile = await getOne('profiles', { userId: req.userId });
  if (!profile) {
    throw httpError(400, 'Profile not found');
  }

  let count = 0;
  if (env.SEED_SAMPLE_DATA) {
    const result = await syncInternshipsForProfile(profile);
    count = result.count;
  }

  const internships = await getPlacementDrives({ postedDate: -1 });
  res.json({
    count: count || internships.length,
    internships: internships.map(withDriveDefaults),
    emailOnly: !env.SEED_SAMPLE_DATA,
  });
});

export default {
  getInternships,
  getInternshipById,
  parsePlacementEmail,
  verifyDrive,
  syncInternships,
};
