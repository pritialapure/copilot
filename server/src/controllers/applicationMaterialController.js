import { generateResumeVariant } from '../agents/applicationPreparationAgent.js';
import { extractTextFromPdfBuffer } from '../agents/profileAgent.js';
import { create, getAll, getById, getOne, updateById } from '../services/repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { textToPdf } from '../utils/pdf.js';
import { extractSkills, uniqueStrings } from '../utils/text.js';
import { withProfileDefaults } from './profileController.js';

async function markApplicationPreparing(userId, internshipId) {
  const existing = await getOne('applications', { userId, internshipId });
  if (!existing) return create('applications', { userId, internshipId, status: 'TO_APPLY', notes: '' });
  if (existing.status === 'SAVED' || existing.status === 'ELIGIBLE') {
    return updateById('applications', existing._id, { status: 'TO_APPLY' });
  }
  return existing;
}

export const generateApplicationMaterial = asyncHandler(async (req, res) => {
  const { internshipId, baseResumeId = '', jdText = '' } = req.body || {};
  if (!internshipId) throw httpError(400, 'internshipId is required');

  const [rawProfile, internship] = await Promise.all([
    getOne('profiles', { userId: req.userId }),
    getById('internships', internshipId),
  ]);
  if (!rawProfile) throw httpError(404, 'Profile not found');
  const profile = withProfileDefaults(rawProfile);

  const hasProfileSignal =
    Boolean(profile.resumeText) ||
    profile.skills.length > 0 ||
    profile.projects.length > 0;
  if (!hasProfileSignal) {
    throw httpError(400, 'Upload a resume or add skills/projects to your profile before tailoring');
  }
  if (!internship) throw httpError(404, 'Placement drive not found');

  const existingVersions = await getAll('resumeVersions', {
    userId: req.userId,
    internshipId,
  });
  const versionNumber = existingVersions.length + 1;

  const variant = await generateResumeVariant(profile, internship, {
    baseResumeId,
    jdText,
  });

  const resumeVersion = await create('resumeVersions', {
    userId: req.userId,
    internshipId,
    versionNumber,
    ...variant,
  });

  await markApplicationPreparing(req.userId, internshipId);
  res.status(201).json({ resumeVersion });
});

export const updateApplicationMaterial = asyncHandler(async (req, res) => {
  const resumeVersion = await getById('resumeVersions', req.params.id);
  if (!resumeVersion || String(resumeVersion.userId) !== String(req.userId)) {
    throw httpError(404, 'Resume version not found');
  }
  const { content, approved } = req.body || {};
  const updates = {};
  if (typeof content === 'string') updates.content = content;
  if (typeof approved === 'boolean') updates.approved = approved;

  const updated = await updateById('resumeVersions', resumeVersion._id, updates);
  res.json({ resumeVersion: updated });
});

export const approveApplicationMaterial = asyncHandler(async (req, res) => {
  const resumeVersion = await getById('resumeVersions', req.body.resumeVersionId);
  if (!resumeVersion || String(resumeVersion.userId) !== String(req.userId)) {
    throw httpError(404, 'Resume version not found');
  }
  res.json({
    resumeVersion: await updateById('resumeVersions', resumeVersion._id, { approved: true }),
  });
});

export const listApplicationMaterials = asyncHandler(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.internshipId) {
    filter.internshipId = req.query.internshipId;
  }
  res.json({
    resumeVersions: await getAll('resumeVersions', filter, { createdAt: -1 }),
  });
});

export const parseJdPdf = asyncHandler(async (req, res) => {
  if (!req.file) throw httpError(400, 'No JD PDF file uploaded');
  if (req.file.mimetype !== 'application/pdf') throw httpError(400, 'Only PDF files are allowed');

  let jdText = '';
  try {
    jdText = await extractTextFromPdfBuffer(req.file.buffer);
  } catch {
    throw httpError(422, 'Failed to read JD PDF');
  }
  if (!jdText || jdText.length < 20) {
    throw httpError(422, 'JD PDF text is empty or unreadable');
  }

  const skillsExtracted = extractSkills(jdText);
  const { internshipId, saveToDrive } = req.body || {};

  if (internshipId && String(saveToDrive) === 'true') {
    const drive = await getById('internships', internshipId);
    if (drive) {
      await updateById('internships', drive._id, {
        description: jdText,
        skillsRequired: uniqueStrings([...(drive.skillsRequired || []), ...skillsExtracted]),
      });
    }
  }

  res.json({ jdText, skillsExtracted });
});

export const getApplicationMaterialPdf = asyncHandler(async (req, res) => {
  const resumeVersion = await getById('resumeVersions', req.params.id);
  if (!resumeVersion || String(resumeVersion.userId) !== String(req.userId)) {
    throw httpError(404, 'Resume version not found');
  }
  const internship = await getById('internships', resumeVersion.internshipId);
  const slug = `${internship?.company || 'company'}-${internship?.title || 'resume'}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  res
    .set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="careerpilot-${slug}-v${resumeVersion.versionNumber || 1}.pdf"`,
    })
    .send(textToPdf(resumeVersion.content));
});
