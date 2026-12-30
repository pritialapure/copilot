import { upsert, getAll, getOne } from '../services/repository.js';
import { extractSkills, uniqueStrings } from '../utils/text.js';
import { httpError } from '../utils/httpError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  computeMissingFields,
  deterministicParsePlacementEmail,
  normalizeBranchTokens,
  normalizeDegrees,
  parsePlacementDate,
} from '../services/placementEmailParser.js';
import { DRIVE_TYPES, PLACEMENT_RESTRICTIONS } from '../models/Internship.js';

function mapDriveType(rawType) {
  const val = String(rawType || '').trim().toUpperCase();
  if (DRIVE_TYPES.includes(val)) return val;
  if (/ppo/i.test(val)) return 'INTERNSHIP_PPO';
  if (/intern/i.test(val)) return 'INTERNSHIP';
  if (/full|fte|recruitment/i.test(val)) return 'FTE';
  if (/trainee/i.test(val)) return 'TRAINEE';
  return 'INTERNSHIP';
}

function normalizeIngestItem(raw) {
  const rawSubject = String(raw.rawSubject || raw.subject || '').trim();
  const rawText = String(raw.rawText || raw.emailBody || raw.body || '').trim();
  const sender = String(raw.sender || raw.from || '').trim();
  const receivedAt = raw.receivedAt || raw.emailDate || null;
  const sourceMessageId = raw.sourceMessageId || raw.messageId || raw.emailId || undefined;

  // Run deterministic parser on raw email (if provided) so subject-line deadlines,
  // branches, bond details, and multi-round selection processes are never missed.
  const parsedFromEmail = (rawSubject || rawText)
    ? deterministicParsePlacementEmail({
        subject: rawSubject,
        body: rawText,
        sender,
        receivedAt,
        messageId: sourceMessageId || '',
      })
    : null;

  const company = String(raw.company || parsedFromEmail?.company || '').trim();
  const incomingRoles = Array.isArray(raw.roles)
    ? raw.roles.map((r) => String(r || '').trim()).filter(Boolean)
    : raw.role
      ? [String(raw.role).trim()]
      : [];
  const roles = uniqueStrings([...incomingRoles, ...(parsedFromEmail?.roles || [])]);

  const rawTitle = String(raw.title || '').trim();
  const title = (rawTitle && rawTitle.toLowerCase() !== 'title' ? rawTitle : '') ||
    roles[0] ||
    parsedFromEmail?.title ||
    '';

  if (!company || !title) {
    throw httpError(400, 'Each placement drive needs at least company and title/role');
  }

  const applyLink = String(
    raw.applyLink || raw.applicationLink || raw.link || parsedFromEmail?.applyLink || ''
  ).trim();
  const jdLink = String(raw.jdLink || parsedFromEmail?.jdLink || '').trim();
  const description = String(
    raw.description || raw.summary || parsedFromEmail?.description || ''
  ).trim();
  const location = String(raw.location || parsedFromEmail?.location || '').trim();
  const workMode = String(raw.workMode || parsedFromEmail?.workMode || '').trim();
  const duration = String(raw.duration || parsedFromEmail?.duration || '').trim();
  const packageOrStipend = String(
    raw.packageOrStipend || raw.salaryOrStipend || parsedFromEmail?.packageOrStipend || ''
  ).trim();

  const skillsRequired = Array.isArray(raw.skillsRequired) && raw.skillsRequired.length
    ? raw.skillsRequired.map((s) => String(s).toLowerCase().trim()).filter(Boolean)
    : uniqueStrings([
        ...extractSkills(`${title} ${description} ${rawText}`),
        ...(parsedFromEmail?.skillsRequired || []),
      ]);

  const deadline = parsePlacementDate(raw.deadline) || parsedFromEmail?.deadline || null;
  const testDate = parsePlacementDate(raw.testDate) || parsedFromEmail?.testDate || null;
  const interviewDate = parsePlacementDate(raw.interviewDate) || parsedFromEmail?.interviewDate || null;
  const postedDate = raw.postedDate ? new Date(raw.postedDate) : (parsePlacementDate(receivedAt) || new Date());

  // Normalize eligibility without inventing missing criteria
  const rawElig = typeof raw.eligibility === 'object' && raw.eligibility !== null
    ? raw.eligibility
    : { rawText: String(raw.eligibility || '').trim() };

  const branchSourceText = [
    ...(Array.isArray(raw.eligibleBranches) ? raw.eligibleBranches : [raw.eligibleBranches]),
    ...(Array.isArray(rawElig.branches) ? rawElig.branches : [rawElig.branches]),
    rawElig.rawText,
  ].filter(Boolean).join(' ');

  const degreeSourceText = [
    ...(Array.isArray(raw.eligibleDegrees) ? raw.eligibleDegrees : [raw.eligibleDegrees]),
    ...(Array.isArray(rawElig.degrees) ? rawElig.degrees : [rawElig.degrees]),
    rawElig.rawText,
  ].filter(Boolean).join(' ');

  const branches = uniqueStrings([
    ...normalizeBranchTokens(branchSourceText),
    ...(parsedFromEmail?.eligibility?.branches || []),
  ]);
  const degrees = uniqueStrings([
    ...normalizeDegrees(degreeSourceText),
    ...(parsedFromEmail?.eligibility?.degrees || []),
  ]);

  const batchList = [
    ...(Array.isArray(rawElig.graduationYears) ? rawElig.graduationYears : []),
    ...(raw.batch ? [Number(raw.batch)] : []),
    ...(parsedFromEmail?.eligibility?.graduationYears || []),
  ].filter((y) => Number.isFinite(y) && y > 2000);

  const minCgpa =
    typeof raw.minCgpa === 'number'
      ? raw.minCgpa
      : typeof rawElig.minCgpa === 'number'
        ? rawElig.minCgpa
        : parsedFromEmail?.eligibility?.minCgpa ?? null;

  const maxActiveBacklogs =
    typeof raw.maxActiveBacklogs === 'number'
      ? raw.maxActiveBacklogs
      : typeof rawElig.maxActiveBacklogs === 'number'
        ? rawElig.maxActiveBacklogs
        : parsedFromEmail?.eligibility?.maxActiveBacklogs ?? null;

  const placementRestrictionRaw =
    raw.placementRestriction ||
    rawElig.placementRestriction ||
    parsedFromEmail?.eligibility?.placementRestriction ||
    'NONE';
  const placementRestriction = PLACEMENT_RESTRICTIONS.includes(placementRestrictionRaw)
    ? placementRestrictionRaw
    : 'NONE';

  const selectionRounds = Array.isArray(raw.selectionRounds) && raw.selectionRounds.length
    ? raw.selectionRounds.map((r) =>
        typeof r === 'string'
          ? { name: r.trim(), scheduledAt: null, mode: '', notes: '' }
          : {
              name: String(r.name || '').trim(),
              scheduledAt: parsePlacementDate(r.scheduledAt),
              mode: String(r.mode || '').trim(),
              notes: String(r.notes || '').trim(),
            }
      ).filter((r) => r.name)
    : parsedFromEmail?.selectionRounds || [];

  const normalized = {
    title,
    company,
    roles: roles.length ? roles : [title],
    driveType: mapDriveType(raw.driveType || raw.opportunityType || parsedFromEmail?.driveType),
    description,
    skillsRequired,
    location: location || 'Not specified',
    workMode,
    packageOrStipend,
    duration,
    bondDetails: {
      period: String(raw.bondDetails?.period || parsedFromEmail?.bondDetails?.period || '').trim(),
      amount: String(raw.bondDetails?.amount || parsedFromEmail?.bondDetails?.amount || '').trim(),
      rawText: String(raw.bondDetails?.rawText || raw.bondDetails || parsedFromEmail?.bondDetails?.rawText || '').trim(),
    },
    eligibility: {
      degrees,
      branches,
      branchNotes: String(rawElig.branchNotes || parsedFromEmail?.eligibility?.branchNotes || '').trim(),
      graduationYears: [...new Set(batchList)],
      minCgpa,
      maxActiveBacklogs,
      placementRestriction,
      rawText: String(rawElig.rawText || parsedFromEmail?.eligibility?.rawText || '').trim(),
    },
    jdLink,
    applyLink,
    source: raw.source || 'College Placement Cell',
    deadline,
    testDate,
    interviewDate,
    selectionRounds,
    postedDate: isNaN(postedDate?.getTime()) ? new Date() : postedDate,
    emailReference: {
      messageId: sourceMessageId || '',
      subject: rawSubject,
      sender,
      receivedAt: parsePlacementDate(receivedAt),
      rawText,
    },
    driveStatus: 'OPEN',
    embedding: [],
    ingestedAt: new Date(),
  };

  normalized.missingFields = computeMissingFields(normalized);
  normalized.verificationStatus = 'NEEDS_REVIEW';

  if (sourceMessageId) {
    normalized.sourceMessageId = sourceMessageId;
  }
  return normalized;
}

export const ingestInternships = asyncHandler(async (req, res) => {
  // Accept a single opportunity object, or { internships: [...] }, or { drives: [...] }, or a bare array.
  const items = Array.isArray(req.body)
    ? req.body
    : Array.isArray(req.body?.internships)
      ? req.body.internships
      : Array.isArray(req.body?.drives)
        ? req.body.drives
        : (req.body?.title || req.body?.company)
          ? [req.body]
          : null;

  if (!items || !items.length) {
    throw httpError(400, 'Body must be a drive object, an array, or { internships: [...] }');
  }

  const results = [];
  const errors = [];

  for (const raw of items) {
    try {
      const normalized = normalizeIngestItem(raw);
      const filter = normalized.sourceMessageId
        ? { sourceMessageId: normalized.sourceMessageId }
        : { title: normalized.title, company: normalized.company, applyLink: normalized.applyLink };

      // True idempotency: never overwrite an already-ingested email (preserves user verification & richer fields)
      if (normalized.sourceMessageId) {
        const existing = await getOne('internships', { sourceMessageId: normalized.sourceMessageId });
        if (existing) {
          results.push(existing);
          continue;
        }
      }

      const saved = await upsert('internships', filter, normalized, normalized);
      results.push(saved);
    } catch (err) {
      errors.push({ item: raw?.title || raw?.company || 'unknown', message: err.message });
    }
  }

  res.status(201).json({
    count: results.length,
    internships: results,
    drives: results,
    errors: errors.length ? errors : undefined,
  });
});

export const listIngestedInternships = asyncHandler(async (req, res) => {
  const internships = await getAll('internships', { source: 'College Placement Cell' }, { postedDate: -1 });
  res.json({ internships, drives: internships });
});

export default { ingestInternships, listIngestedInternships };