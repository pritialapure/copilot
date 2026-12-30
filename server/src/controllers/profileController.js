import { v4 as uuidv4 } from 'uuid';
import { getOne, updateById, create, getAll, deleteWhere } from '../services/repository.js';
import { parseResume } from '../agents/profileAgent.js';
import { PLACEMENT_STATUSES } from '../models/Profile.js';
import { httpError } from '../utils/httpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseListInput, summarizeText, uniqueStrings } from '../utils/text.js';

function normalizeNullableNumber(value, { min = -Infinity, max = Infinity, integer = false, label = 'value' } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw httpError(400, `${label} must be between ${min} and ${max}`);
  }
  return integer ? Math.trunc(num) : Math.round(num * 100) / 100;
}

function normalizeUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeStringArray(arr) {
  if (!Array.isArray(arr)) {
    return typeof arr === 'string' ? parseListInput(arr) : [];
  }
  return uniqueStrings(arr.map((item) => String(item || '').trim()));
}

function normalizeProjects(projects) {
  if (!Array.isArray(projects)) return [];
  return projects
    .map((item) => {
      if (typeof item === 'string') {
        const title = item.trim();
        return title
          ? { id: uuidv4(), title, description: '', techStack: [], highlights: [], link: '' }
          : null;
      }
      if (!item || typeof item !== 'object') return null;
      const title = String(item.title || '').trim();
      const description = String(item.description || '').trim();
      if (!title && !description) return null;
      return {
        id: item.id || uuidv4(),
        title: title || 'Untitled Project',
        description,
        techStack: normalizeStringArray(item.techStack),
        highlights: Array.isArray(item.highlights)
          ? item.highlights.map((h) => String(h || '').trim()).filter(Boolean)
          : [],
        link: normalizeUrl(item.link),
      };
    })
    .filter(Boolean);
}

function normalizeInternships(internships) {
  if (!Array.isArray(internships)) return [];
  return internships
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const company = String(item.company || '').trim();
      const role = String(item.role || '').trim();
      const duration = String(item.duration || '').trim();
      const description = String(item.description || '').trim();
      if (!company && !role && !description) return null;
      return {
        id: item.id || uuidv4(),
        company,
        role,
        duration,
        description,
        highlights: Array.isArray(item.highlights)
          ? item.highlights.map((h) => String(h || '').trim()).filter(Boolean)
          : [],
      };
    })
    .filter(Boolean);
}

export function withProfileDefaults(profile) {
  if (!profile) return profile;
  return {
    fullName: '',
    prn: '',
    collegeEmail: '',
    phone: '',
    collegeName: '',
    dateOfBirth: '',
    gender: '',
    degree: '',
    branch: '',
    graduationYear: null,
    cgpa: null,
    tenthPercent: null,
    twelfthPercent: null,
    diplomaPercent: null,
    aggregatePercent: null,
    activeBacklogs: null,
    totalBacklogs: null,
    placementStatus: 'UNPLACED',
    skills: [],
    technicalAchievements: [],
    personalAchievements: [],
    certifications: [],
    projects: [],
    internships: [],
    experience: [],
    education: [],
    resumes: [],
    ...profile,
    links: {
      github: '',
      leetcode: '',
      hackerrank: '',
      linkedin: '',
      portfolio: '',
      ...(profile.links || {}),
    },
    codingStats: {
      leetcodeSolvedCount: null,
      codechefRating: null,
      codechefUrl: '',
      hackerrankStars: null,
      hackerearthRating: null,
      hackerearthUrl: '',
      cocubesScore: null,
      ...(profile.codingStats || {}),
    },
    preferences: {
      roles: [],
      location: '',
      workMode: '',
      stipendRange: '',
      ...(profile.preferences || {}),
    },
  };
}

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await getOne('profiles', { userId: req.userId });
  if (!profile) {
    throw httpError(404, 'Profile not found');
  }
  res.json({ profile: withProfileDefaults(profile) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const existing = await getOne('profiles', { userId: req.userId });
  if (!existing) {
    throw httpError(404, 'Profile not found');
  }
  const current = withProfileDefaults(existing);
  const body = req.body || {};

  const updates = {};
  if (body.fullName !== undefined) updates.fullName = String(body.fullName || '').trim();
  if (body.prn !== undefined) updates.prn = String(body.prn || '').trim().toUpperCase();
  if (body.collegeEmail !== undefined) updates.collegeEmail = String(body.collegeEmail || '').trim().toLowerCase();
  if (body.phone !== undefined) updates.phone = String(body.phone || '').trim();
  if (body.collegeName !== undefined) updates.collegeName = String(body.collegeName || '').trim();
  if (body.dateOfBirth !== undefined) updates.dateOfBirth = String(body.dateOfBirth || '').trim();
  if (body.gender !== undefined) updates.gender = String(body.gender || '').trim();
  if (body.degree !== undefined) updates.degree = String(body.degree || '').trim();
  if (body.branch !== undefined) updates.branch = String(body.branch || '').trim();

  const graduationYear = normalizeNullableNumber(body.graduationYear, {
    min: 2000,
    max: 2040,
    integer: true,
    label: 'Graduation year',
  });
  if (graduationYear !== undefined) updates.graduationYear = graduationYear;

  const cgpa = normalizeNullableNumber(body.cgpa, {
    min: 0,
    max: 10,
    integer: false,
    label: 'CGPA',
  });
  if (cgpa !== undefined) updates.cgpa = cgpa;

  for (const [fieldKey, fieldLabel] of [
    ['tenthPercent', '10th %'],
    ['twelfthPercent', '12th %'],
    ['diplomaPercent', 'Diploma %'],
    ['aggregatePercent', 'Aggregate %'],
  ]) {
    const pct = normalizeNullableNumber(body[fieldKey], {
      min: 0,
      max: 100,
      integer: false,
      label: fieldLabel,
    });
    if (pct !== undefined) updates[fieldKey] = pct;
  }

  const activeBacklogs = normalizeNullableNumber(body.activeBacklogs, {
    min: 0,
    max: 50,
    integer: true,
    label: 'Active backlogs',
  });
  if (activeBacklogs !== undefined) updates.activeBacklogs = activeBacklogs;

  const totalBacklogs = normalizeNullableNumber(body.totalBacklogs, {
    min: 0,
    max: 100,
    integer: true,
    label: 'Total backlogs',
  });
  if (totalBacklogs !== undefined) updates.totalBacklogs = totalBacklogs;

  if (body.placementStatus !== undefined) {
    if (!PLACEMENT_STATUSES.includes(body.placementStatus)) {
      throw httpError(400, 'Invalid placement status');
    }
    updates.placementStatus = body.placementStatus;
  }

  if (body.skills !== undefined) {
    updates.skills = normalizeStringArray(body.skills);
  }
  if (body.technicalAchievements !== undefined) {
    updates.technicalAchievements = Array.isArray(body.technicalAchievements)
      ? body.technicalAchievements.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
  }
  if (body.personalAchievements !== undefined) {
    updates.personalAchievements = Array.isArray(body.personalAchievements)
      ? body.personalAchievements.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
  }
  if (body.certifications !== undefined) {
    updates.certifications = Array.isArray(body.certifications)
      ? body.certifications.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
  }
  if (body.projects !== undefined) {
    updates.projects = normalizeProjects(body.projects);
  }
  if (body.internships !== undefined) {
    const normalizedInternships = normalizeInternships(body.internships);
    updates.internships = normalizedInternships;
    if (body.experience === undefined) {
      updates.experience = normalizedInternships.map((item) =>
        [item.role, item.company && `at ${item.company}`, item.duration && `(${item.duration})`]
          .filter(Boolean)
          .join(' ')
      );
    }
  }
  if (body.experience !== undefined) {
    updates.experience = Array.isArray(body.experience)
      ? body.experience.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
  }
  if (body.education !== undefined) {
    updates.education = Array.isArray(body.education)
      ? body.education.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
  }
  if (body.links && typeof body.links === 'object') {
    updates.links = {
      github: body.links.github !== undefined ? normalizeUrl(body.links.github) : current.links.github,
      leetcode: body.links.leetcode !== undefined ? normalizeUrl(body.links.leetcode) : current.links.leetcode,
      hackerrank: body.links.hackerrank !== undefined ? normalizeUrl(body.links.hackerrank) : current.links.hackerrank,
      linkedin: body.links.linkedin !== undefined ? normalizeUrl(body.links.linkedin) : current.links.linkedin,
      portfolio: body.links.portfolio !== undefined ? normalizeUrl(body.links.portfolio) : current.links.portfolio,
    };
  }
  if (body.codingStats && typeof body.codingStats === 'object') {
    const cs = body.codingStats;
    updates.codingStats = {
      leetcodeSolvedCount:
        cs.leetcodeSolvedCount !== undefined
          ? normalizeNullableNumber(cs.leetcodeSolvedCount, { min: 0, max: 10000, integer: true, label: 'LeetCode solved count' })
          : current.codingStats.leetcodeSolvedCount,
      codechefRating:
        cs.codechefRating !== undefined
          ? normalizeNullableNumber(cs.codechefRating, { min: 0, max: 7, integer: true, label: 'CodeChef rating' })
          : current.codingStats.codechefRating,
      codechefUrl: cs.codechefUrl !== undefined ? normalizeUrl(cs.codechefUrl) : current.codingStats.codechefUrl,
      hackerrankStars:
        cs.hackerrankStars !== undefined
          ? normalizeNullableNumber(cs.hackerrankStars, { min: 0, max: 5, integer: true, label: 'HackerRank stars' })
          : current.codingStats.hackerrankStars,
      hackerearthRating:
        cs.hackerearthRating !== undefined
          ? normalizeNullableNumber(cs.hackerearthRating, { min: 0, max: 5, integer: true, label: 'HackerEarth rating' })
          : current.codingStats.hackerearthRating,
      hackerearthUrl: cs.hackerearthUrl !== undefined ? normalizeUrl(cs.hackerearthUrl) : current.codingStats.hackerearthUrl,
      cocubesScore:
        cs.cocubesScore !== undefined
          ? normalizeNullableNumber(cs.cocubesScore, { min: 0, max: 800, integer: true, label: 'CoCubes score' })
          : current.codingStats.cocubesScore,
    };
  }
  if (body.preferences && typeof body.preferences === 'object') {
    updates.preferences = {
      roles: body.preferences.roles !== undefined
        ? parseListInput(body.preferences.roles)
        : current.preferences.roles,
      location: body.preferences.location !== undefined
        ? String(body.preferences.location || '').trim()
        : current.preferences.location,
      workMode: body.preferences.workMode !== undefined
        ? String(body.preferences.workMode || '').trim()
        : current.preferences.workMode,
      stipendRange: body.preferences.stipendRange !== undefined
        ? String(body.preferences.stipendRange || '').trim()
        : current.preferences.stipendRange,
    };
  }

  const updated = await updateById('profiles', existing._id, updates);
  res.json({ profile: withProfileDefaults(updated) });
});

export const getResumeHistory = asyncHandler(async (req, res) => {
  const history = await getAll('resumeHistory', { userId: req.userId }, { createdAt: -1 });
  res.json({ history });
});

export const uploadResume = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw httpError(400, 'No file uploaded');
  }

  if (req.file.mimetype !== 'application/pdf') {
    throw httpError(400, 'Only PDF files are allowed');
  }

  if (req.file.size > 5 * 1024 * 1024) {
    throw httpError(400, 'File size must be less than 5MB');
  }

  let parsed;
  try {
    parsed = await parseResume(req.file.buffer);
  } catch (err) {
    throw httpError(422, 'Failed to parse resume or resume text is empty');
  }

  if (!parsed.resumeText || parsed.resumeText.length < 30) {
    throw httpError(422, 'Resume text too short or empty');
  }

  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }
  const profile = withProfileDefaults(rawProfile);

  const setAsDefault = req.body?.setAsDefault !== 'false';
  const existingResumes = Array.isArray(profile.resumes) ? [...profile.resumes] : [];

  // Archive previous active resume if replacing default
  if (setAsDefault && profile.resumeText) {
    const resumeVersionCount = await getAll('resumeVersions', { userId: req.userId });
    const matches = await getAll('matches', { userId: req.userId });
    const internships = await getAll('internships');
    const internshipMap = new Map(internships.map((i) => [String(i._id), i]));
    const topMatches = matches
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((m) => {
        const linked = internshipMap.get(String(m.internshipId));
        return {
          title: linked?.title || 'Opportunity',
          company: linked?.company || 'Unknown',
          score: m.score,
        };
      });
    const highMatchCount = matches.filter((m) => m.score >= 80).length;

    const versionCount = await getAll('resumeHistory', { userId: req.userId });
    const label = `Resume #${versionCount.length + 1}`;

    await create('resumeHistory', {
      userId: req.userId,
      label,
      skills: profile.skills,
      summary: summarizeText(profile.resumeText, 200),
      topMatches,
      matchCount: matches.length,
      highMatchCount,
      resumeVersionCount: resumeVersionCount.length,
      supersededAt: new Date(),
    });
  }

  const cleanLabel = String(req.body?.label || '').trim()
    || req.file.originalname.replace(/\.pdf$/i, '')
    || `Resume #${existingResumes.length + 1}`;

  const newResumeDoc = {
    _id: uuidv4(),
    label: cleanLabel,
    fileName: req.file.originalname || 'resume.pdf',
    resumeText: parsed.resumeText,
    skills: parsed.skills,
    summary: parsed.summary,
    isDefault: setAsDefault || existingResumes.length === 0,
    uploadedAt: new Date(),
  };

  const nextResumes = [
    ...existingResumes.map((r) => (newResumeDoc.isDefault ? { ...r, isDefault: false } : r)),
    newResumeDoc,
  ];

  // Non-destructively enrich centralized profile without wiping student edits
  const mergedSkills = req.body?.replaceSkills === 'true'
    ? parsed.skills
    : uniqueStrings([...(profile.skills || []), ...(parsed.skills || [])]);

  const nextLinks = {
    github: profile.links.github || parsed.extractedLinks?.github || '',
    leetcode: profile.links.leetcode || parsed.extractedLinks?.leetcode || '',
    hackerrank: profile.links.hackerrank || parsed.extractedLinks?.hackerrank || '',
    linkedin: profile.links.linkedin || parsed.extractedLinks?.linkedin || '',
    portfolio: profile.links.portfolio || parsed.extractedLinks?.portfolio || '',
  };

  const profileUpdates = {
    resumes: nextResumes,
    skills: mergedSkills,
    links: nextLinks,
    collegeEmail: profile.collegeEmail || parsed.contactHints?.email || '',
    phone: profile.phone || parsed.contactHints?.phone || '',
    education: profile.education?.length ? profile.education : parsed.education,
    experience: profile.experience?.length ? profile.experience : parsed.experience,
    projects: profile.projects?.length ? profile.projects : normalizeProjects(parsed.projects),
  };

  if (newResumeDoc.isDefault) {
    profileUpdates.resumeText = parsed.resumeText;
    profileUpdates.embedding = parsed.embedding;
    await deleteWhere('matches', { userId: req.userId });
    await deleteWhere('resumeVersions', { userId: req.userId });
  }

  const updatedProfile = await updateById('profiles', profile._id, profileUpdates);

  res.json({
    profile: withProfileDefaults(updatedProfile),
    resume: newResumeDoc,
    summary: parsed.summary,
    pipelineReset: newResumeDoc.isDefault,
  });
});

export const setDefaultResume = asyncHandler(async (req, res) => {
  const { resumeId } = req.params;
  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }
  const profile = withProfileDefaults(rawProfile);
  const target = (profile.resumes || []).find((r) => r._id === resumeId);
  if (!target) {
    throw httpError(404, 'Resume document not found');
  }

  const nextResumes = profile.resumes.map((r) => ({
    ...r,
    isDefault: r._id === resumeId,
  }));

  const updated = await updateById('profiles', profile._id, {
    resumes: nextResumes,
    resumeText: target.resumeText,
  });

  await deleteWhere('matches', { userId: req.userId });
  await deleteWhere('resumeVersions', { userId: req.userId });

  res.json({ profile: withProfileDefaults(updated) });
});

export const deleteResume = asyncHandler(async (req, res) => {
  const { resumeId } = req.params;
  const rawProfile = await getOne('profiles', { userId: req.userId });
  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }
  const profile = withProfileDefaults(rawProfile);
  const target = (profile.resumes || []).find((r) => r._id === resumeId);
  if (!target) {
    throw httpError(404, 'Resume document not found');
  }

  let remaining = profile.resumes.filter((r) => r._id !== resumeId);
  let nextResumeText = profile.resumeText;

  if (target.isDefault) {
    if (remaining.length > 0) {
      remaining = remaining.map((r, idx) => ({ ...r, isDefault: idx === remaining.length - 1 }));
      nextResumeText = remaining[remaining.length - 1].resumeText || '';
    } else {
      nextResumeText = '';
    }
    await deleteWhere('matches', { userId: req.userId });
    await deleteWhere('resumeVersions', { userId: req.userId });
  }

  const updated = await updateById('profiles', profile._id, {
    resumes: remaining,
    resumeText: nextResumeText,
  });

  res.json({ profile: withProfileDefaults(updated) });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const { roles, location, workMode, stipendRange } = req.body;

  const profile = await getOne('profiles', { userId: req.userId });
  if (!profile) {
    throw httpError(404, 'Profile not found');
  }

  const currentPrefs = profile.preferences || {};
  const preferences = {
    roles: roles !== undefined ? parseListInput(roles) : currentPrefs.roles || [],
    location: location !== undefined ? location : currentPrefs.location || '',
    workMode: workMode !== undefined ? workMode : currentPrefs.workMode || '',
    stipendRange: stipendRange !== undefined ? stipendRange : currentPrefs.stipendRange || '',
  };

  const updated = await updateById('profiles', profile._id, { preferences });
  res.json({ profile: withProfileDefaults(updated) });
});

export default {
  getProfile,
  updateProfile,
  getResumeHistory,
  uploadResume,
  setDefaultResume,
  deleteResume,
  updatePreferences,
};
