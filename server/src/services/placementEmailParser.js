import axios from 'axios';
import { env } from '../config/env.js';
import { extractSkills, uniqueStrings } from '../utils/text.js';

const BRANCH_PATTERNS = [
  { canonical: 'CS', regex: /\b(?:CSE|CS|Computer\s+Science(?:\s+and\s+Engineering)?|Computer\s+Engineering|Comp)\b/gi },
  { canonical: 'IT', regex: /\b(?:IT|Information\s+Technology)\b/gi },
  { canonical: 'CS-AI', regex: /\bCS[\s-]*AI\b(?![&\s-]*ML|[&\s-]*DS)/gi },
  { canonical: 'CS-AIML', regex: /\b(?:CS[\s-]*AIML|AI[\s&-]*ML|Artificial\s+Intelligence\s+and\s+Machine\s+Learning)\b/gi },
  { canonical: 'CS-AI&DS', regex: /\b(?:CS[\s-]*AI&DS|AI[\s&-]*DS|Artificial\s+Intelligence\s+and\s+Data\s+Science)\b/gi },
  { canonical: 'CS-Regional', regex: /\bCS[\s-]*Regional\b/gi },
  { canonical: 'E&TC', regex: /\b(?:E\s*&\s*TC|ENTC|ECE|Electronics\s*(?:&|and)\s*Telecommunication)\b/gi },
  { canonical: 'Mechanical', regex: /\b(?:Mechanical|Mech)\b/gi },
  { canonical: 'Civil', regex: /\bCivil\b/gi },
  { canonical: 'Electrical', regex: /\bElectrical\b/gi },
  { canonical: 'MCA', regex: /\bMCA\b/gi },
];

const CS_ALLIED_BRANCHES = ['CS', 'IT', 'CS-AI', 'CS-AIML', 'CS-AI&DS', 'CS-Regional'];

export function normalizeBranchTokens(text) {
  if (!text) return [];
  const found = new Set();
  const str = String(text);

  if (/cs\s*allied|computer\s+allied|allied\s+branches/i.test(str)) {
    CS_ALLIED_BRANCHES.forEach((b) => found.add(b));
  }

  // Handle slash-separated shorthand like "CS/IT" before word-boundary checks
  if (/\bCS\s*\/\s*IT\b/i.test(str)) {
    found.add('CS');
    found.add('IT');
  }

  for (const { canonical, regex } of BRANCH_PATTERNS) {
    regex.lastIndex = 0;
    if (regex.test(str)) {
      found.add(canonical);
    }
  }

  return Array.from(found);
}

export function normalizeDegrees(text) {
  if (!text) return [];
  const found = new Set();
  const str = String(text);
  if (/B\.?\s*E\.?\s*\/?\s*B\.?\s*Tech\.?|B\.?\s*Tech\b|\bB\.?\s*E\b/i.test(str)) {
    found.add('BE/BTech');
  }
  if (/M\.?\s*E\.?\s*\/?\s*M\.?\s*Tech\.?|M\.?\s*Tech\b/i.test(str)) {
    found.add('ME/MTech');
  }
  if (/\bMCA\b/i.test(str)) found.add('MCA');
  if (/\bBCA\b/i.test(str)) found.add('BCA');
  return Array.from(found);
}

export function parsePlacementDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw.getTime()) ? null : raw;
  const text = String(raw).trim();
  if (!text) return null;

  // Match "22 December 2026, 11:00 AM" or "22 Dec 2026 11:00 am"
  const monthNames = {
    january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3,
    april: 4, apr: 4, may: 5, june: 6, jun: 6, july: 7, jul: 7,
    august: 8, aug: 8, september: 9, sep: 9, sept: 9, october: 10, oct: 10,
    november: 11, nov: 11, december: 12, dec: 12,
  };
  const namedDate = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[^0-9]{1,12}(\d{1,2}):(\d{2})\s*(am|pm)?)?/i);
  if (namedDate && monthNames[namedDate[2].toLowerCase()]) {
    const day = Number(namedDate[1]);
    const month = monthNames[namedDate[2].toLowerCase()];
    const year = Number(namedDate[3]);
    let hour = namedDate[4] ? Number(namedDate[4]) : 23;
    const minute = namedDate[5] ? Number(namedDate[5]) : 59;
    const ampm = namedDate[6]?.toLowerCase();
    if (ampm === 'pm' && hour < 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;

    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
    const parsed = new Date(iso);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // Match DD-MM-YYYY or DD/MM/YYYY with optional time ("till 04:00 PM", "at 11:00 am")
  const dmy = text.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:[^0-9]{1,12}(\d{1,2}):(\d{2})\s*(am|pm)?)?/i);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    let hour = dmy[4] ? Number(dmy[4]) : 23;
    const minute = dmy[5] ? Number(dmy[5]) : 59;
    const ampm = dmy[6]?.toLowerCase();
    if (ampm === 'pm' && hour < 12) hour += 12;
    if (ampm === 'am' && hour === 12) hour = 0;

    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
    const parsed = new Date(iso);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const parsed = new Date(`${text}T23:59:00+05:30`);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  const fallback = new Date(text);
  return isNaN(fallback.getTime()) ? null : fallback;
}

function matchLineValue(text, labels) {
  for (const label of labels) {
    const regex = new RegExp(`(?:^|\\n)\\s*[•*-]?\\s*${label}\\s*[:\\-–]\\s*(.+)`, 'im');
    const m = text.match(regex);
    if (m && m[1]) {
      return m[1].trim();
    }
  }
  return '';
}

function extractSelectionRounds(text) {
  const sectionMatch = text.match(/Selection\s+process\s*[:\-]?\s*([\s\S]*?)(?:\n\s*(?:About\s+Company|Internship\s+details|What\s+you|Last\s+Date|Registration\s+Link|Kindly\s+click|Best\s+Regards)|$)/i);
  if (!sectionMatch) return [];
  const block = sectionMatch[1];
  const lines = block
    .split('\n')
    .map((l) => l.trim())
    .filter((l) =>
      /^\d+[.)]\s+/.test(l) ||
      /^[-•*]\s+/.test(l) ||
      /^(?:First|Second|Third|Fourth|Fifth|Final)\s+(?:Round|Stage)\s*[–\-:]/i.test(l)
    );

  return lines.map((line) => {
    const name = line.replace(/^\d+[.)]\s+|^[-•*]\s+/, '').trim();
    const mode = /in[\s-]*person|on[\s-]*site|office/i.test(name)
      ? 'In-person'
      : /online|virtual|remote/i.test(name)
        ? 'Online'
        : '';
    return { name, scheduledAt: null, mode, notes: '' };
  });
}

function extractRoles(subject, body) {
  const combined = `${subject}\n${body}`;
  const inlineRole =
    matchLineValue(combined, ['Role', 'Position', 'Job Role', 'Designation']) ||
    (subject.match(/(?:Position|Role)\s*:\s*([^|]+)/i)?.[1] || '').trim();

  const roles = [];
  if (inlineRole) {
    roles.push(inlineRole);
  }

  const rolesBlock = body.match(/Roles?\s*:\s*\n([\s\S]*?)(?:\n\s*(?:Bond|Job|Eligible|CTC|Stipend|Kindly|Last\s+Date|Registration)|$)/i);
  if (rolesBlock) {
    const lines = rolesBlock[1]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\d+[.)]\s+/.test(l));
    for (const line of lines) {
      const cleaned = line.replace(/^\d+[.)]\s+/, '').trim();
      if (cleaned && !roles.includes(cleaned)) roles.push(cleaned);
    }
  }

  return uniqueStrings(roles);
}

function extractLinks(text) {
  // Strip email signature so placement-officer social links are never treated as apply links
  const bodyWithoutSig = String(text || '').split(/\n\s*Best\s+Regards\b/i)[0] || '';
  const urls = bodyWithoutSig.match(/https?:\/\/[^\s)<>"]+/gi) || [];
  let applyLink = '';
  let jdLink = '';

  const regLine = bodyWithoutSig.match(/(?:Registration\s*Link|Apply\s*Link|Application\s*Link|Form\s*Link)\s*[:\-–]\s*(https?:\/\/[^\s)<>"]+)/i);
  if (regLine) applyLink = regLine[1].trim();

  const jdLine = bodyWithoutSig.match(/(?:JD\s*[^:\n]*|Job\s+Description[^:\n]*)\s*[:\-–]\s*(https?:\/\/[^\s)<>"]+)/i);
  if (jdLine) jdLink = jdLine[1].trim();

  for (const rawUrl of urls) {
    const url = rawUrl.replace(/[.,;]+$/, '');
    if (!applyLink && /docs\.google\.com\/forms|forms\.gle/i.test(url)) {
      applyLink = url;
    } else if (!jdLink && /drive\.google\.com/i.test(url)) {
      jdLink = url;
    }
  }

  if (!applyLink) {
    const explicitApply = urls.find((u) => /(?:apply|register|careers|jobs|greenhouse|lever|ashby|workday)/i.test(u));
    if (explicitApply) applyLink = explicitApply.replace(/[.,;]+$/, '');
  }

  return { applyLink, jdLink };
}

function detectPlacementRestriction(text) {
  if (/only\s+unplaced\s+students/i.test(text) || /unplaced\s+students\s+can\s+apply/i.test(text)) {
    return 'UNPLACED_ONLY';
  }
  if (/do\s+not\s+have\s+(?:an?\s+)?internship(?:\s+offer)?/i.test(text)) {
    return 'NO_INTERNSHIP_OFFER';
  }
  return 'NONE';
}

function detectMinCgpa(text) {
  const m =
    text.match(/(?:min(?:imum)?\s*cgpa|cgpa\s*(?:criteria|cutoff|required|>=|>|:)?)\s*[:\-–>=]*\s*(\d(?:\.\d{1,2})?)/i) ||
    text.match(/(\d(?:\.\d{1,2})?)\s*(?:\+|and\s+above)?\s*cgpa/i);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) && val > 0 && val <= 10 ? val : null;
}

function detectMaxBacklogs(text) {
  if (/no\s+(?:active|live|current)\s+backlogs?/i.test(text) || /zero\s+(?:active|live)?\s*backlogs?/i.test(text)) {
    return 0;
  }
  const m = text.match(/(?:max(?:imum)?\s*(?:active\s*)?backlogs?|backlogs?\s*(?:allowed|limit)?)\s*[:\-–<=]*\s*(\d+)/i);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) && val >= 0 ? val : null;
}

export function deterministicParsePlacementEmail({ subject = '', body = '', sender = '', receivedAt = null, messageId = '' }) {
  const cleanSubject = String(subject || '').trim();
  const cleanBody = String(body || '').trim();
  const combined = `${cleanSubject}\n${cleanBody}`.trim();

  // Company
  let company = matchLineValue(cleanBody, ['Name of the Company', 'Company Name', 'Company', 'Organization']);
  if (!company && cleanSubject) {
    const subjComp = cleanSubject.match(/^(.+?)\s+(?:Recruitment|Internship|Campus|Placement|Hiring)\s+Drive/i);
    if (subjComp) company = subjComp[1].trim();
  }

  // Roles & Title
  const roles = extractRoles(cleanSubject, cleanBody);
  const title = roles[0] || (cleanSubject ? cleanSubject.split('||')[0].trim() : '');

  // Drive Type
  let driveType = 'INTERNSHIP';
  const hasInternship = /internship/i.test(combined);
  const hasPpo = /\bPPO\b|pre[-\s]?placement/i.test(combined);
  const hasTrainee = /\btrainee\b/i.test(combined);
  const hasRecruitment = /recruitment\s+drive|full[-\s]?time/i.test(combined);
  if (hasInternship && hasPpo) driveType = 'INTERNSHIP_PPO';
  else if (hasInternship) driveType = 'INTERNSHIP';
  else if (hasRecruitment) driveType = 'FTE';
  else if (hasTrainee) driveType = 'TRAINEE';

  // Branches, Degrees, Batch
  const bodyBranchLine = matchLineValue(cleanBody, ['Eligible Branch', 'Eligible Branches', 'Branch', 'Branches']);
  const subjBranchSegment = (cleanSubject.match(/\(([^)]+)\)/)?.[1] || '');
  const branches = uniqueStrings([
    ...normalizeBranchTokens(bodyBranchLine),
    ...normalizeBranchTokens(subjBranchSegment),
  ]);

  const degreeLine = matchLineValue(cleanBody, ['Eligible Degree', 'Qualification', 'Degree']) || cleanSubject;
  const degrees = normalizeDegrees(degreeLine);

  const batchLine = matchLineValue(cleanBody, ['Eligible Batch', 'Batch', 'Graduation Year']) || cleanSubject;
  const years = uniqueStrings((batchLine.match(/\b20[2-3]\d\b/g) || [])).map(Number);

  const minCgpa = detectMinCgpa(combined);
  const maxActiveBacklogs = detectMaxBacklogs(combined);
  const placementRestriction = detectPlacementRestriction(combined);

  // Compensation & Duration
  const stipend =
    matchLineValue(cleanBody, ['Internship stipend', 'Stipend']) ||
    (cleanSubject.match(/(?:Internship\s+)?[Ss]tipend\s*:\s*([^|]+)/)?.[1] || '').trim();
  const ppoOrCtc =
    matchLineValue(cleanBody, ['CTC\\s*\\(PPO[^)]*\\)', 'PPO package', 'CTC', 'Package', 'Salary']) ||
    (cleanSubject.match(/CTC[^:]*:\s*([^|]+)/i)?.[1] || '').trim();

  const packageParts = [];
  if (stipend) packageParts.push(`Stipend: ${stipend}`);
  if (ppoOrCtc) packageParts.push(`CTC/PPO: ${ppoOrCtc}`);
  const packageOrStipend = packageParts.join(' | ');

  const duration =
    matchLineValue(cleanBody, ['Duration of the internship', 'Internship Duration', 'Duration']) ||
    (cleanSubject.match(/Duration\s*:\s*([^|]+)/i)?.[1] || '').trim();

  // Location & Work Mode
  const rawLocation =
    matchLineValue(cleanBody, ['Job location', 'Location']) ||
    (cleanSubject.match(/Job\s+Location\s*:\s*([^|]+)/i)?.[1] || '').trim();
  let workMode = matchLineValue(cleanBody, ['Mode', 'Work Mode']);
  if (!workMode) {
    if (/in-?office|on-?site/i.test(`${rawLocation} ${cleanBody}`)) workMode = 'On-site';
    else if (/hybrid/i.test(`${rawLocation} ${cleanBody}`)) workMode = 'Hybrid';
    else if (/remote|work from home/i.test(`${rawLocation} ${cleanBody}`)) workMode = 'Remote';
  }
  const location = rawLocation.replace(/\((?:in-office|hybrid|remote)\)/i, '').trim();

  // Bond details
  const bondPeriod = matchLineValue(cleanBody, ['Bond Period', 'Service Agreement']);
  const bondAmountLine = matchLineValue(cleanBody, ['Bond Amount']);
  const bondBlock = cleanBody.match(/Bond\s*(?:Period|Amount)[\s\S]{0,280}/i)?.[0]?.trim() || '';

  // Deadline (body or subject)
  const rawDeadline =
    matchLineValue(cleanBody, ['Registration Deadline', 'Last Date to Register', 'Last date to apply', 'Last Date to Apply', 'Deadline']) ||
    (cleanSubject.match(/Last\s+date\s+to\s+(?:register|apply)\s*:\s*([^|]+)/i)?.[1] || '').trim();
  const deadline = parsePlacementDate(rawDeadline);

  // Links & Selection Rounds
  const { applyLink, jdLink } = extractLinks(cleanBody);
  const selectionRounds = extractSelectionRounds(cleanBody);
  const skillsRequired = extractSkills(combined);

  // Build concise summary without copying huge email boilerplate
  const summaryParts = [];
  if (company) summaryParts.push(`${company} ${driveType === 'FTE' ? 'recruitment' : 'internship'} drive`);
  if (roles.length) summaryParts.push(`for ${roles.join(', ')}`);
  if (location) summaryParts.push(`in ${location}`);
  if (duration) summaryParts.push(`(${duration})`);
  const description = cleanBody
    ? `${summaryParts.join(' ')}.\n\n${cleanBody.slice(0, 1500)}`.trim()
    : summaryParts.join(' ');

  const eligibility = {
    degrees,
    branches,
    branchNotes: bodyBranchLine || subjBranchSegment || '',
    graduationYears: years,
    minCgpa,
    maxActiveBacklogs,
    placementRestriction,
    rawText: [degreeLine && `Degree: ${degrees.join(', ')}`, bodyBranchLine && `Branch: ${bodyBranchLine}`, minCgpa !== null && `Min CGPA: ${minCgpa}`, maxActiveBacklogs !== null && `Max Backlogs: ${maxActiveBacklogs}`]
      .filter(Boolean)
      .join(' | '),
  };

  return {
    title: title || 'Placement Opportunity',
    company,
    roles,
    driveType,
    description,
    skillsRequired,
    location,
    workMode,
    packageOrStipend,
    duration,
    bondDetails: {
      period: bondPeriod,
      amount: bondAmountLine,
      rawText: bondBlock,
    },
    eligibility,
    jdLink,
    applyLink,
    deadline,
    selectionRounds,
    testDate: null,
    interviewDate: null,
    source: 'College Placement Cell',
    emailReference: {
      messageId: messageId || '',
      subject: cleanSubject,
      sender: String(sender || '').trim(),
      receivedAt: parsePlacementDate(receivedAt),
      rawText: cleanBody,
    },
  };
}

export async function parsePlacementEmailWithAI(input) {
  const base = deterministicParsePlacementEmail(input);

  if (!env.GEMINI_API_KEY) {
    return base;
  }

  try {
    const prompt = `Extract structured college placement drive fields from this email (Subject + Body).
Rules:
- Never invent or assume missing data. Use null if a number/date/field is not explicitly stated.
- Return valid JSON only matching keys: company, roles (array), driveType (INTERNSHIP|FTE|INTERNSHIP_PPO|TRAINEE), degrees (array), branches (array), graduationYears (number array), minCgpa (number|null), maxActiveBacklogs (number|null), placementRestriction (NONE|UNPLACED_ONLY|NO_INTERNSHIP_OFFER), packageOrStipend, duration, location, workMode, deadline (YYYY-MM-DD HH:mm or YYYY-MM-DD or null), applyLink, jdLink, selectionRounds (array of strings).

Subject: ${input.subject || ''}
Body:
${String(input.body || '').slice(0, 5000)}`;

    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      },
      { timeout: 10000 }
    );

    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return base;
    const ai = JSON.parse(text);

    return {
      ...base,
      company: base.company || ai.company || '',
      roles: base.roles.length ? base.roles : uniqueStrings(ai.roles || []),
      title: base.roles[0] || ai.roles?.[0] || base.title,
      driveType: base.driveType !== 'UNKNOWN' ? base.driveType : ai.driveType || base.driveType,
      location: base.location || ai.location || '',
      workMode: base.workMode || ai.workMode || '',
      packageOrStipend: base.packageOrStipend || ai.packageOrStipend || '',
      duration: base.duration || ai.duration || '',
      applyLink: base.applyLink || ai.applyLink || '',
      jdLink: base.jdLink || ai.jdLink || '',
      deadline: base.deadline || parsePlacementDate(ai.deadline),
      eligibility: {
        ...base.eligibility,
        degrees: base.eligibility.degrees.length ? base.eligibility.degrees : normalizeDegrees((ai.degrees || []).join(' ')),
        branches: base.eligibility.branches.length ? base.eligibility.branches : normalizeBranchTokens((ai.branches || []).join(' ')),
        graduationYears: base.eligibility.graduationYears.length ? base.eligibility.graduationYears : (ai.graduationYears || []).filter(Number.isFinite),
        minCgpa: base.eligibility.minCgpa ?? (typeof ai.minCgpa === 'number' ? ai.minCgpa : null),
        maxActiveBacklogs: base.eligibility.maxActiveBacklogs ?? (typeof ai.maxActiveBacklogs === 'number' ? ai.maxActiveBacklogs : null),
        placementRestriction: base.eligibility.placementRestriction !== 'NONE'
          ? base.eligibility.placementRestriction
          : ai.placementRestriction || 'NONE',
      },
      selectionRounds: base.selectionRounds.length
        ? base.selectionRounds
        : (Array.isArray(ai.selectionRounds) ? ai.selectionRounds.map((name) => ({ name: String(name), scheduledAt: null, mode: '', notes: '' })) : []),
    };
  } catch (err) {
    console.warn('⚠️  Gemini placement email parse fallback to deterministic parser:', err.message);
    return base;
  }
}

export function computeMissingFields(drive) {
  const missing = [];
  if (!drive.applyLink) missing.push('applyLink');
  if (!drive.deadline) missing.push('deadline');
  if (!drive.eligibility?.branches?.length) missing.push('branches');
  if (drive.eligibility?.minCgpa === null || drive.eligibility?.minCgpa === undefined) missing.push('minCgpa');
  if (drive.eligibility?.maxActiveBacklogs === null || drive.eligibility?.maxActiveBacklogs === undefined) missing.push('maxActiveBacklogs');
  if (!drive.packageOrStipend) missing.push('packageOrStipend');
  return missing;
}
