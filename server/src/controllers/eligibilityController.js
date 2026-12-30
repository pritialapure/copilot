import { getAll, getById, getOne, upsert } from '../services/repository.js';
import { getPlacementDrives } from '../services/driveQuery.js';
import { evaluateDriveEligibility } from '../services/eligibilityService.js';
import { withProfileDefaults } from './profileController.js';
import { withDriveDefaults } from './internshipController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

function summarizeChecks(checks) {
  return {
    total: checks.length,
    eligible: checks.filter((c) => c.status === 'ELIGIBLE').length,
    notEligible: checks.filter((c) => c.status === 'NOT_ELIGIBLE').length,
    needsVerification: checks.filter((c) => c.status === 'NEEDS_VERIFICATION').length,
  };
}

export const getEligibilityOverview = asyncHandler(async (req, res) => {
  const [rawProfile, drives] = await Promise.all([
    getOne('profiles', { userId: req.userId }),
    getPlacementDrives({ postedDate: -1 }),
  ]);

  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }

  const profile = withProfileDefaults(rawProfile);
  const checks = drives.map((rawDrive) => {
    const drive = withDriveDefaults(rawDrive);
    const evaluation = evaluateDriveEligibility(profile, drive);
    return {
      internshipId: drive._id,
      company: drive.company,
      title: drive.title,
      ...evaluation,
    };
  });

  res.json({
    summary: summarizeChecks(checks),
    checks,
  });
});

export const evaluateAllEligibility = asyncHandler(async (req, res) => {
  const { driveId } = req.body || {};
  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }
  const profile = withProfileDefaults(rawProfile);

  const drives = driveId
    ? [await getById('internships', driveId)].filter(Boolean)
    : await getPlacementDrives({ postedDate: -1 });

  if (driveId && drives.length === 0) {
    throw httpError(404, 'Placement drive not found');
  }

  const savedChecks = [];
  for (const rawDrive of drives) {
    const drive = withDriveDefaults(rawDrive);
    const evaluation = evaluateDriveEligibility(profile, drive);
    const saved = await upsert(
      'eligibilityChecks',
      { userId: req.userId, internshipId: drive._id },
      { userId: req.userId, internshipId: drive._id, ...evaluation },
      evaluation
    );
    savedChecks.push({
      ...saved,
      company: drive.company,
      title: drive.title,
    });
  }

  res.json({
    summary: summarizeChecks(savedChecks),
    checks: savedChecks,
  });
});

export const getDriveEligibility = asyncHandler(async (req, res) => {
  const [rawProfile, rawDrive] = await Promise.all([
    getOne('profiles', { userId: req.userId }),
    getById('internships', req.params.driveId),
  ]);

  if (!rawProfile) throw httpError(404, 'Profile not found');
  if (!rawDrive) throw httpError(404, 'Placement drive not found');

  const profile = withProfileDefaults(rawProfile);
  const drive = withDriveDefaults(rawDrive);
  const check = evaluateDriveEligibility(profile, drive);

  res.json({
    check: {
      internshipId: drive._id,
      company: drive.company,
      title: drive.title,
      ...check,
    },
  });
});

export default {
  getEligibilityOverview,
  evaluateAllEligibility,
  getDriveEligibility,
};
