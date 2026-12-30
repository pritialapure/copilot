import { create, getAll, getById, getOne, updateById } from '../services/repository.js';
import { buildStudentPacket, prepareApplicationPacket } from '../services/applicationAssistantService.js';
import { withProfileDefaults } from './profileController.js';
import { withDriveDefaults } from './internshipController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

export const getProfilePacket = asyncHandler(async (req, res) => {
  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) throw httpError(404, 'Profile not found');
  const profile = withProfileDefaults(rawProfile);

  let drive = null;
  let tailoredResume = null;
  if (req.query.driveId) {
    const rawDrive = await getById('internships', req.query.driveId);
    if (!rawDrive) throw httpError(404, 'Placement drive not found');
    drive = withDriveDefaults(rawDrive);
    const versions = await getAll('resumeVersions', { userId: req.userId, internshipId: drive._id }, { createdAt: -1 });
    tailoredResume = versions.find((v) => v.approved) || versions[0] || null;
  }

  res.json({ packet: buildStudentPacket(profile, drive, tailoredResume) });
});

export const prepareAssistant = asyncHandler(async (req, res) => {
  const { driveId = '', formText = '', questions = [], saveDraft = false, reviewedAnswers = null } = req.body || {};

  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) throw httpError(404, 'Profile not found');
  const profile = withProfileDefaults(rawProfile);

  let drive = null;
  let tailoredResume = null;
  if (driveId) {
    const rawDrive = await getById('internships', driveId);
    if (!rawDrive) throw httpError(404, 'Placement drive not found');
    drive = withDriveDefaults(rawDrive);
    const versions = await getAll('resumeVersions', { userId: req.userId, internshipId: drive._id }, { createdAt: -1 });
    tailoredResume = versions.find((v) => v.approved) || versions[0] || null;
  }

  const prepared = prepareApplicationPacket({
    profile,
    drive,
    tailoredResume,
    formText,
    questions,
  });

  if (saveDraft && driveId) {
    const answersToSave = Array.isArray(reviewedAnswers) ? reviewedAnswers : prepared.mappedFields;
    const existingApp = await getOne('applications', { userId: req.userId, internshipId: driveId });
    if (existingApp) {
      await updateById('applications', existingApp._id, {
        preparedAnswers: answersToSave,
        reviewedBeforeApply: true,
        tailoredResumeId: tailoredResume?._id || existingApp.tailoredResumeId || '',
      });
    } else {
      await create('applications', {
        userId: req.userId,
        internshipId: driveId,
        status: 'PREPARING',
        preparedAnswers: answersToSave,
        reviewedBeforeApply: true,
        tailoredResumeId: tailoredResume?._id || '',
        notes: '',
      });
    }
  }

  res.json(prepared);
});

export default { getProfilePacket, prepareAssistant };
