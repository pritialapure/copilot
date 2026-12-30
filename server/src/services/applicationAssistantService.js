import { hasSkillMention, normalizeSkill, uniqueStrings } from '../utils/text.js';

export function formatMobile10Digits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

function formatProjectsSummary(projects = [], driveKeywords = []) {
  if (!projects.length) return '';
  const scored = projects
    .map((p) => {
      const item = typeof p === 'string'
        ? { title: p, techStack: [], description: '', link: '' }
        : p;
      const text = `${item.title || ''} ${(item.techStack || []).join(' ')} ${item.description || ''}`;
      const score = driveKeywords.filter((k) => hasSkillMention(text, k)).length;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored
    .map(({ item }, idx) => {
      const stack = item.techStack?.length ? ` [${item.techStack.join(', ')}]` : '';
      const desc = item.description ? `: ${item.description}` : '';
      return `${idx + 1}. ${item.title}${stack}${desc}`;
    })
    .join('\n');
}

function formatInternshipsSummary(internships = [], experience = []) {
  if (internships.length) {
    return internships
      .map((i, idx) => {
        const header = [i.role, i.company && `at ${i.company}`, i.duration && `(${i.duration})`]
          .filter(Boolean)
          .join(' ');
        return `${idx + 1}. ${header}${i.description ? ` — ${i.description}` : ''}`;
      })
      .join('\n');
  }
  if (experience.length) return experience.join('\n');
  return '';
}

export function buildStudentPacket(profile = {}, drive = null, tailoredResume = null) {
  const links = profile.links || {};
  const stats = profile.codingStats || {};
  const driveSkills = (drive?.skillsRequired || []).map(normalizeSkill);
  const orderedSkills = uniqueStrings(profile.skills || []).sort(
    (a, b) =>
      Number(driveSkills.includes(normalizeSkill(b))) -
      Number(driveSkills.includes(normalizeSkill(a)))
  );

  return {
    identity: {
      fullName: profile.fullName || '',
      prn: profile.prn || '',
      collegeEmail: profile.collegeEmail || '',
      phone: profile.phone || '',
      mobile10Digit: formatMobile10Digits(profile.phone),
      dateOfBirth: profile.dateOfBirth || '',
      gender: profile.gender || '',
      collegeName: profile.collegeName || '',
    },
    academics: {
      degree: profile.degree || '',
      branch: profile.branch || '',
      graduationYear: profile.graduationYear ?? '',
      cgpa: profile.cgpa ?? '',
      aggregatePercent: profile.aggregatePercent ?? (profile.cgpa ? Number((profile.cgpa * 9.5).toFixed(2)) : ''),
      tenthPercent: profile.tenthPercent ?? '',
      twelfthPercent: profile.twelfthPercent ?? '',
      diplomaPercent: profile.diplomaPercent ?? '',
      activeBacklogs: profile.activeBacklogs ?? '',
      totalBacklogs: profile.totalBacklogs ?? '',
      placementStatus: profile.placementStatus || 'UNPLACED',
    },
    links: {
      github: links.github || '',
      leetcode: links.leetcode || '',
      hackerrank: links.hackerrank || '',
      linkedin: links.linkedin || '',
      portfolio: links.portfolio || '',
      codechef: stats.codechefUrl || '',
      hackerearth: stats.hackerearthUrl || '',
    },
    codingStats: {
      leetcodeSolvedCount: stats.leetcodeSolvedCount ?? '',
      codechefRating: stats.codechefRating ?? '',
      hackerrankStars: stats.hackerrankStars ?? '',
      hackerearthRating: stats.hackerearthRating ?? '',
      cocubesScore: stats.cocubesScore ?? '',
    },
    narratives: {
      skills: orderedSkills.join(', '),
      projects: formatProjectsSummary(profile.projects || [], driveSkills),
      internships: formatInternshipsSummary(profile.internships || [], profile.experience || []),
      technicalAchievements: (profile.technicalAchievements || []).join('\n'),
      personalAchievements: (profile.personalAchievements || []).join('\n'),
      certifications: (profile.certifications || []).join('\n'),
    },
    recommendedResume: tailoredResume
      ? {
          _id: tailoredResume._id,
          versionNumber: tailoredResume.versionNumber || 1,
          baseResumeLabel: tailoredResume.baseResumeLabel || 'Tailored Resume',
          approved: Boolean(tailoredResume.approved),
        }
      : null,
  };
}

const NOISE_LINE_REGEX = /^(?:switch accounts|the name, email address and photo|\*\s*indicates required question|never submit passwords|this form was created inside|does this form look suspicious|google forms|date|very poor|excellent|male|female|be|btech|cs|it|cs-aiml|cs-\s*regional|cse-ai|cse-\s*ai&ds|2027|\d{1,2}|upload 1 supported file.*)$/i;
const COLLEGE_OPTION_REGEX = /^Pimpri Chinchwad Education Trust/i;

export function parseGoogleFormQuestions(formText = '') {
  const lines = String(formText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const questions = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === '*') {
      if (questions.length > 0) questions[questions.length - 1].required = true;
      continue;
    }
    if (/@/.test(line) && /switch accounts/i.test(line)) continue;
    if (NOISE_LINE_REGEX.test(line) || COLLEGE_OPTION_REGEX.test(line)) continue;

    // Detect if next line is standalone "*"
    const nextIsStar = lines[i + 1] === '*';
    const nextIsUpload = /^Upload 1 supported file/i.test(lines[i + 1] || '');
    const required = nextIsStar || /\*$/.test(line);
    const cleanLabel = line.replace(/\*$/, '').trim();
    if (!cleanLabel || cleanLabel.length < 2) continue;

    questions.push({
      question: cleanLabel,
      required,
      isUploadHint: nextIsUpload,
    });
    if (nextIsStar) i++;
  }
  return questions;
}

function mapSingleQuestion(qObj, packet, drive, profile) {
  const rawQuestion = typeof qObj === 'string' ? qObj : qObj.question;
  const question = String(rawQuestion || '').trim();
  const lower = question.toLowerCase();
  const required = Boolean(qObj?.required);
  const mentionsNa = /mention\s*["']?na["']?/i.test(question);
  const mentionsZero = /mention\s*["']?0["']?/i.test(question);

  const result = (suggestedValue, fieldType, status, source, note = '') => ({
    question,
    required,
    fieldType,
    status,
    suggestedValue: suggestedValue === null || suggestedValue === undefined ? '' : String(suggestedValue),
    source,
    note,
  });

  // 1. File uploads
  if (qObj?.isUploadHint || /upload|proof of.*certific|updated resume/i.test(lower)) {
    if (/resume/i.test(lower)) {
      const rec = packet.recommendedResume;
      return result(
        rec ? `Tailored Resume v${rec.versionNumber} (${rec.baseResumeLabel})${rec.approved ? ' — Approved' : ' — Pending Approval'}` : 'Upload your base resume PDF',
        'FILE_UPLOAD',
        'MANUAL_UPLOAD',
        'Resume Vault / Tailoring Studio',
        rec
          ? 'Download your tailored PDF from Resume Preparation above and upload it manually (Google Forms requires direct file selection).'
          : 'Generate or download your tailored PDF first, then upload it in Google Forms.'
      );
    }
    return result(
      '',
      'FILE_UPLOAD',
      'MANUAL_UPLOAD',
      'Student Documents',
      'Select and upload the supporting PDF/certificate directly in Google Forms.'
    );
  }

  // 2. Identity & Contact
  if (/university\s*prn|prn\s*number|\bprn\b/i.test(lower)) {
    return packet.identity.prn
      ? result(packet.identity.prn, 'TEXT', 'READY', 'Profile: PRN')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: PRN', 'Add your PRN in Student Profile.');
  }
  if (/full\s*name|student\s*name|^name$/i.test(lower)) {
    return packet.identity.fullName
      ? result(packet.identity.fullName, 'TEXT', 'READY', 'Profile: Full Name')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: Full Name', 'Add your Full Name in Student Profile.');
  }
  if (/email/i.test(lower)) {
    return packet.identity.collegeEmail
      ? result(packet.identity.collegeEmail, 'TEXT', 'READY', 'Profile: College Email')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: College Email', 'Add your College Email in Student Profile.');
  }
  if (/mobile|phone|contact\s*no/i.test(lower)) {
    const val = /10\s*digits\s*only|do\s*not\s*write\s*\+91/i.test(lower)
      ? packet.identity.mobile10Digit
      : packet.identity.phone;
    return val
      ? result(val, 'TEXT', 'READY', 'Profile: Phone', /10\s*digits/i.test(lower) ? 'Formatted to 10 digits without +91 or 0.' : '')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: Phone', 'Add your mobile number in Student Profile.');
  }
  if (/date\s*of\s*birth|\bdob\b/i.test(lower)) {
    return packet.identity.dateOfBirth
      ? result(packet.identity.dateOfBirth, 'TEXT', 'READY', 'Profile: DOB')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: DOB', 'Add your Date of Birth in Student Profile.');
  }
  if (/\bgender\b/i.test(lower)) {
    return packet.identity.gender
      ? result(packet.identity.gender, 'CHOICE', 'READY', 'Profile: Gender')
      : result('', 'CHOICE', 'NEEDS_PROFILE_DATA', 'Profile: Gender', 'Select your gender in Student Profile.');
  }
  if (/college\s*name/i.test(lower)) {
    return packet.identity.collegeName
      ? result(packet.identity.collegeName, 'CHOICE', 'READY', 'Profile: College Name')
      : result('', 'CHOICE', 'NEEDS_PROFILE_DATA', 'Profile: College Name', 'Add your College Name in Student Profile.');
  }

  // 3. Academics
  if (/^degree\b|qualification/i.test(lower)) {
    return packet.academics.degree
      ? result(packet.academics.degree, 'CHOICE', 'READY', 'Profile: Degree')
      : result('', 'CHOICE', 'NEEDS_PROFILE_DATA', 'Profile: Degree');
  }
  if (/specialization|branch/i.test(lower)) {
    return packet.academics.branch
      ? result(packet.academics.branch, 'CHOICE', 'READY', 'Profile: Branch')
      : result('', 'CHOICE', 'NEEDS_PROFILE_DATA', 'Profile: Branch');
  }
  if (/year\s*of\s*graduation|passing\s*year|batch/i.test(lower)) {
    return packet.academics.graduationYear
      ? result(packet.academics.graduationYear, 'CHOICE', 'READY', 'Profile: Graduation Year')
      : result('', 'CHOICE', 'NEEDS_PROFILE_DATA', 'Profile: Graduation Year');
  }
  if (/10th\s*%|ssc/i.test(lower)) {
    return packet.academics.tenthPercent !== ''
      ? result(packet.academics.tenthPercent, 'TEXT', 'READY', 'Profile: 10th %')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: 10th %', 'Add 10th % in Student Profile.');
  }
  if (/12th\s*%|hsc/i.test(lower)) {
    return packet.academics.twelfthPercent !== ''
      ? result(packet.academics.twelfthPercent, 'TEXT', 'READY', 'Profile: 12th %')
      : result(required ? '' : 'NA', 'TEXT', packet.academics.diplomaPercent !== '' ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: 12th %');
  }
  if (/diploma\s*%/i.test(lower)) {
    return packet.academics.diplomaPercent !== ''
      ? result(packet.academics.diplomaPercent, 'TEXT', 'READY', 'Profile: Diploma %')
      : result('NA', 'TEXT', 'READY', 'Profile: Diploma %', 'Left as NA if you completed 12th instead of Diploma.');
  }
  if (/aggregate\s*%|cgpa/i.test(lower)) {
    if (/cgpa/i.test(lower) && packet.academics.cgpa !== '') {
      return result(packet.academics.cgpa, 'TEXT', 'READY', 'Profile: CGPA');
    }
    if (packet.academics.aggregatePercent !== '') {
      const estimated = profile.aggregatePercent === null || profile.aggregatePercent === undefined;
      return result(
        packet.academics.aggregatePercent,
        'TEXT',
        estimated ? 'NEEDS_PROFILE_DATA' : 'READY',
        'Profile: Aggregate %',
        estimated ? 'Add exact BE/BTech Aggregate % in Student Profile rather than relying on CGPA conversion.' : ''
      );
    }
    return result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: CGPA / Aggregate %');
  }

  // 4. Links & Coding Ratings
  if (/github/i.test(lower)) {
    return packet.links.github
      ? result(packet.links.github, 'TEXT', 'READY', 'Profile: GitHub URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: GitHub URL');
  }
  if (/linkedin/i.test(lower)) {
    return packet.links.linkedin
      ? result(packet.links.linkedin, 'TEXT', 'READY', 'Profile: LinkedIn URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: LinkedIn URL');
  }
  if (/leetcode.*(?:score|count|solved|problem)/i.test(lower)) {
    const cnt = packet.codingStats.leetcodeSolvedCount;
    return cnt !== ''
      ? result(cnt, 'TEXT', 'READY', 'Profile: LeetCode Solved Count')
      : result(mentionsZero ? '0' : '', 'TEXT', mentionsZero ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: LeetCode Solved Count', 'Verify your solved problem count (do not enter contest rating).');
  }
  if (/leetcode.*(?:link|profile|url)|^leetcode$/i.test(lower)) {
    return packet.links.leetcode
      ? result(packet.links.leetcode, 'TEXT', 'READY', 'Profile: LeetCode URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: LeetCode URL');
  }
  if (/codechef.*rating/i.test(lower) && !/link|url|profile/i.test(lower)) {
    const rating = packet.codingStats.codechefRating;
    return rating !== ''
      ? result(rating, 'CHOICE', 'READY', 'Profile: CodeChef Rating')
      : result('0', 'CHOICE', 'READY', 'Profile: CodeChef Rating', 'Defaulted to 0; update in Profile Links if you have a CodeChef rating.');
  }
  if (/codechef.*(?:link|profile|url)/i.test(lower)) {
    return packet.links.codechef
      ? result(packet.links.codechef, 'TEXT', 'READY', 'Profile: CodeChef URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: CodeChef URL');
  }
  if (/hackerrank.*(?:star|rating)/i.test(lower)) {
    const stars = packet.codingStats.hackerrankStars;
    return stars !== ''
      ? result(stars, 'CHOICE', 'READY', 'Profile: HackerRank Stars')
      : result('0', 'CHOICE', 'READY', 'Profile: HackerRank Stars', 'Defaulted to 0; update in Profile Links if applicable.');
  }
  if (/hackerrank.*(?:link|profile|url)|^hackerrank$/i.test(lower)) {
    return packet.links.hackerrank
      ? result(packet.links.hackerrank, 'TEXT', 'READY', 'Profile: HackerRank URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: HackerRank URL');
  }
  if (/hacker\s*earth.*(?:link|url|profile)/i.test(lower)) {
    return packet.links.hackerearth
      ? result(packet.links.hackerearth, 'TEXT', 'READY', 'Profile: HackerEarth URL')
      : result(mentionsNa ? 'NA' : '', 'TEXT', mentionsNa ? 'READY' : 'NEEDS_PROFILE_DATA', 'Profile: HackerEarth URL');
  }
  if (/hacker\s*earth.*rating/i.test(lower)) {
    const he = packet.codingStats.hackerearthRating;
    return he !== ''
      ? result(he, 'CHOICE', 'READY', 'Profile: HackerEarth Rating')
      : result('0', 'CHOICE', 'READY', 'Profile: HackerEarth Rating');
  }
  if (/cocubes/i.test(lower)) {
    return packet.codingStats.cocubesScore !== ''
      ? result(packet.codingStats.cocubesScore, 'TEXT', 'READY', 'Profile: CoCubes Score')
      : result('', 'TEXT', 'READY', 'Profile: CoCubes Score', 'Optional unless you took CoCubes.');
  }

  // 5. Subjective ratings / custom prompts (check before generic "skills" keyword)
  if (/how\s+would\s+you\s+rate|self[-\s]?rating|communication\s+skills/i.test(lower)) {
    return result('', 'RATING', 'USER_CHOICE', 'Student Choice', 'Select your own honest rating directly in the form.');
  }

  // 6. Skills, Projects, Internships, Achievements, Certifications
  if (/technolog|programming\s*skills|technical\s*skills|\bskills\b/i.test(lower)) {
    return packet.narratives.skills
      ? result(packet.narratives.skills, 'TEXT', 'READY', 'Profile: Technical Skills')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: Technical Skills');
  }
  if (/project\s*info|projects/i.test(lower)) {
    return packet.narratives.projects
      ? result(packet.narratives.projects, 'TEXT', 'READY', 'Profile: Projects (JD-prioritized)')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: Projects');
  }
  if (/internship\s*info|work\s*experience/i.test(lower)) {
    return packet.narratives.internships
      ? result(packet.narratives.internships, 'TEXT', 'READY', 'Profile: Internships')
      : result('NA (Fresher — see Projects)', 'TEXT', 'READY', 'Profile: Internships', 'No prior internships recorded; review before pasting.');
  }
  if (/personal\s*achievement/i.test(lower)) {
    return packet.narratives.personalAchievements
      ? result(packet.narratives.personalAchievements, 'TEXT', 'READY', 'Profile: Personal Achievements')
      : result('', 'TEXT', required ? 'NEEDS_PROFILE_DATA' : 'READY', 'Profile: Personal Achievements');
  }
  if (/technical\s*achievement|hackathon/i.test(lower)) {
    return packet.narratives.technicalAchievements
      ? result(packet.narratives.technicalAchievements, 'TEXT', 'READY', 'Profile: Technical Achievements')
      : result('', 'TEXT', 'NEEDS_PROFILE_DATA', 'Profile: Technical Achievements');
  }
  if (/certific|technical\s*courses/i.test(lower)) {
    const allCerts = profile.certifications || [];
    const topicMatch = question.match(/in\s+([A-Za-z0-9+#]+)/i);
    if (topicMatch && allCerts.length) {
      const topic = topicMatch[1].toLowerCase();
      const filtered = allCerts.filter((c) => c.toLowerCase().includes(topic));
      if (filtered.length) {
        return result(filtered.join('\n'), 'TEXT', 'READY', 'Profile: Certifications');
      }
      return result(
        '',
        'TEXT',
        'READY',
        'Profile: Certifications',
        `No "${topicMatch[1]}"-specific course found in your saved certifications (${allCerts.join('; ')}). Leave blank or enter "NA" if not applicable — never fabricate.`
      );
    }
    return allCerts.length
      ? result(allCerts.join('\n'), 'TEXT', 'READY', 'Profile: Certifications')
      : result('', 'TEXT', 'READY', 'Profile: Certifications');
  }

  return result('', 'TEXT', 'USER_CHOICE', 'Custom Question', 'Review this question and enter your response manually.');
}

export function prepareApplicationPacket({ profile, drive = null, tailoredResume = null, formText = '', questions = [] }) {
  const packet = buildStudentPacket(profile, drive, tailoredResume);
  const parsedQuestions = questions.length
    ? questions.map((q) => (typeof q === 'string' ? { question: q, required: false } : q))
    : parseGoogleFormQuestions(formText);

  const mappedFields = parsedQuestions.map((q) => mapSingleQuestion(q, packet, drive, profile));

  const summary = {
    totalQuestions: mappedFields.length,
    readyCount: mappedFields.filter((m) => m.status === 'READY').length,
    needsProfileCount: mappedFields.filter((m) => m.status === 'NEEDS_PROFILE_DATA').length,
    manualUploadCount: mappedFields.filter((m) => m.status === 'MANUAL_UPLOAD').length,
    userChoiceCount: mappedFields.filter((m) => m.status === 'USER_CHOICE').length,
  };

  return {
    packet,
    mappedFields,
    summary,
  };
}

export default {
  buildStudentPacket,
  parseGoogleFormQuestions,
  prepareApplicationPacket,
};
