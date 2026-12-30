import axios from 'axios';
import { env } from '../config/env.js';
import { generateLocalText } from '../services/ollamaService.js';
import { extractSkills, hasSkillMention, normalizeSkill, uniqueStrings } from '../utils/text.js';

const SKILL_CASING = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  'node.js': 'Node.js',
  'next.js': 'Next.js',
  react: 'React',
  mongodb: 'MongoDB',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL',
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  python: 'Python',
  java: 'Java',
  'c++': 'C++',
  c: 'C',
  git: 'Git',
  github: 'GitHub',
  aws: 'AWS',
  gcp: 'GCP',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  'rest api': 'REST API',
  'rest apis': 'REST APIs',
  'ci/cd': 'CI/CD',
  sdlc: 'SDLC',
  agile: 'Agile',
  llms: 'LLMs',
  llm: 'LLM',
  rag: 'RAG',
  nlp: 'NLP',
  mcp: 'MCP',
  n8n: 'n8n',
  bm25: 'BM25',
  langchain: 'LangChain',
  langgraph: 'LangGraph',
  chromadb: 'ChromaDB',
  'hugging face': 'Hugging Face',
  'scikit-learn': 'scikit-learn',
  'openai api': 'OpenAI API',
  'gemini api': 'Gemini API',
  'mistral ai': 'Mistral AI',
  'machine learning': 'Machine Learning',
  'deep learning': 'Deep Learning',
  'prompt engineering': 'Prompt Engineering',
  transformers: 'Transformers',
  embeddings: 'Embeddings',
  microservices: 'Microservices',
  fastapi: 'FastAPI',
  gradio: 'Gradio',
  serpapi: 'SerpAPI',
  postman: 'Postman',
  tailwindcss: 'TailwindCSS',
};

function prettySkill(skill) {
  const value = normalizeSkill(skill);
  return SKILL_CASING[value] || value.replace(/\b\w/g, (char) => char.toUpperCase());
}

function splitJdSections(jdText) {
  const text = String(jdText || '');
  const goodToHaveMatch = text.match(/Good\s+to\s+Have\s*:([\s\S]*?)(?:\n\s*(?:Why\s+Join|Contact\s+Us|Benefits|About\s+Us)|$)/i);
  const goodToHaveBlock = goodToHaveMatch ? goodToHaveMatch[1] : '';
  const coreBlock = goodToHaveMatch ? text.replace(goodToHaveMatch[0], '') : text;
  return { coreBlock, goodToHaveBlock };
}

function candidateHasSkill(profile, baseResumeText, skill) {
  const profileSkills = (profile.skills || []).map(normalizeSkill);
  const target = normalizeSkill(skill);
  if (profileSkills.some((ps) => ps === target || ps.includes(target) || target.includes(ps))) {
    return true;
  }
  return hasSkillMention(baseResumeText, target);
}

function rankRelevantProjects(projects = [], jdKeywords = []) {
  return projects
    .map((proj) => {
      const item = typeof proj === 'string'
        ? { title: proj, description: '', techStack: [], highlights: [], link: '' }
        : proj;
      const text = `${item.title || ''} ${(item.techStack || []).join(' ')} ${item.description || ''} ${(item.highlights || []).join(' ')}`;
      const matched = jdKeywords.filter((kw) => hasSkillMention(text, kw));
      return { item, score: matched.length, matched };
    })
    .sort((a, b) => b.score - a.score);
}

function rankRelevantInternships(internships = [], experience = [], jdKeywords = []) {
  const items = internships.length
    ? internships.map((i) => ({
        label: `${i.role || 'Intern'}${i.company ? ` at ${i.company}` : ''}${i.duration ? ` (${i.duration})` : ''}`,
        description: i.description || '',
        highlights: i.highlights || [],
      }))
    : (experience || []).map((line) => ({ label: line, description: '', highlights: [] }));

  return items
    .map((entry) => {
      const text = `${entry.label} ${entry.description} ${(entry.highlights || []).join(' ')}`;
      const matched = jdKeywords.filter((kw) => hasSkillMention(text, kw));
      return { entry, score: matched.length, matched };
    })
    .sort((a, b) => b.score - a.score);
}

function buildDeterministicResume({
  profile,
  baseResumeText,
  internship,
  orderedSkills,
  rankedProjects,
  rankedExperience,
  matchedSkills,
}) {
  const lines = [];
  const name = profile.fullName || 'Candidate';
  lines.push(name.toUpperCase());

  const contactParts = [
    profile.collegeEmail,
    profile.phone,
    profile.branch && profile.degree ? `${profile.degree} (${profile.branch})` : profile.branch || profile.degree,
    profile.cgpa !== null && profile.cgpa !== undefined ? `CGPA: ${profile.cgpa}` : '',
  ].filter(Boolean);
  if (contactParts.length) lines.push(contactParts.join(' | '));

  const linkParts = Object.entries(profile.links || {})
    .filter(([, val]) => Boolean(val))
    .map(([k, val]) => `${k[0].toUpperCase() + k.slice(1)}: ${val}`);
  if (linkParts.length) lines.push(linkParts.join(' | '));

  lines.push('');
  lines.push('SUMMARY');
  const summarySkills = matchedSkills.slice(0, 6).map(prettySkill).join(', ');
  const topProjTitle = rankedProjects[0]?.item?.title;
  const summaryPieces = [
    profile.degree || profile.branch
      ? `${[profile.degree, profile.branch].filter(Boolean).join(' in ')} student${profile.graduationYear ? ` (${profile.graduationYear} batch)` : ''}`
      : 'Computer Science / Engineering candidate',
    `targeting the ${internship.title || 'Placement'} role at ${internship.company || 'your organization'}.`,
    summarySkills ? `Hands-on experience with ${summarySkills}.` : '',
    topProjTitle ? `Key project work includes ${topProjTitle}.` : '',
  ].filter(Boolean);
  lines.push(summaryPieces.join(' '));

  if (orderedSkills.length) {
    lines.push('');
    lines.push('TECHNICAL SKILLS');
    lines.push(orderedSkills.map(prettySkill).join(', '));
  }

  if (rankedProjects.length) {
    lines.push('');
    lines.push('RELEVANT PROJECTS');
    rankedProjects.slice(0, 4).forEach(({ item }) => {
      const stack = item.techStack?.length ? ` | ${item.techStack.join(', ')}` : '';
      lines.push(`- ${item.title}${stack}`);
      if (item.description) {
        lines.push(`  ${item.description}`);
      }
      (item.highlights || []).forEach((h) => lines.push(`  * ${h}`));
    });
  }

  if (rankedExperience.length) {
    lines.push('');
    lines.push('EXPERIENCE & INTERNSHIPS');
    rankedExperience.slice(0, 4).forEach(({ entry }) => {
      lines.push(`- ${entry.label}`);
      if (entry.description) lines.push(`  ${entry.description}`);
      (entry.highlights || []).forEach((h) => lines.push(`  * ${h}`));
    });
  }

  const achievements = [
    ...(profile.technicalAchievements || []),
    ...(profile.personalAchievements || []),
  ];
  if (achievements.length) {
    lines.push('');
    lines.push('ACHIEVEMENTS');
    achievements.slice(0, 6).forEach((ach) => lines.push(`- ${ach}`));
  }

  if (profile.education?.length) {
    lines.push('');
    lines.push('EDUCATION');
    profile.education.slice(0, 4).forEach((edu) => lines.push(`- ${edu}`));
  } else if (baseResumeText && !orderedSkills.length && !rankedProjects.length) {
    lines.push('');
    lines.push('BASE RESUME CONTENT');
    lines.push(baseResumeText);
  }

  return lines.join('\n');
}

async function maybePolishSummaryWithAI({ profile, internship, matchedSkills, rankedProjects }) {
  const prompt = `Write a concise 2-sentence professional resume summary for ${profile.fullName || 'this student'} applying for "${internship.title}" at "${internship.company}".
STRICT RULES:
- Use ONLY the verified facts below. Never invent any company, metric, degree, skill, or achievement.
- Verified degree/branch/batch: ${profile.degree || ''} ${profile.branch || ''} ${profile.graduationYear || ''} CGPA: ${profile.cgpa ?? 'N/A'}
- Verified matched skills: ${matchedSkills.map(prettySkill).join(', ') || 'None'}
- Verified top project: ${rankedProjects[0]?.item?.title || 'None'} (${rankedProjects[0]?.item?.description || ''})
Return only the 2-sentence summary text.`;

  if (env.GEMINI_API_KEY) {
    try {
      const res = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
        { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2 } },
        { timeout: 8000 }
      );
      const out = res.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (out && out.length > 30) return out;
    } catch {
      // Fall through to Ollama/deterministic
    }
  }

  const ollamaOut = await generateLocalText(prompt);
  if (ollamaOut && ollamaOut.length > 30 && ollamaOut.length < 600) {
    return ollamaOut;
  }
  return '';
}

export async function generateResumeVariant(profile, internship, options = {}) {
  const baseResumeId = options.baseResumeId || '';
  const selectedResume = (profile.resumes || []).find((r) => r._id === baseResumeId) ||
    (profile.resumes || []).find((r) => r.isDefault) ||
    null;

  const baseResumeText = selectedResume?.resumeText || profile.resumeText || '';
  const jdText = String(options.jdText || internship.description || '').trim();
  const { coreBlock, goodToHaveBlock } = splitJdSections(`${internship.title || ''}\n${jdText}`);

  const coreExtracted = extractSkills(coreBlock);
  const goodToHaveExtracted = extractSkills(goodToHaveBlock).filter((s) => !coreExtracted.includes(s));

  const requiredSkills = uniqueStrings([
    ...(internship.skillsRequired || []),
    ...coreExtracted,
  ].map(normalizeSkill));

  const matchedSkills = requiredSkills.filter((skill) =>
    candidateHasSkill(profile, baseResumeText, skill)
  );
  const missingSkills = requiredSkills.filter((skill) =>
    !candidateHasSkill(profile, baseResumeText, skill)
  );
  const goodToHaveMissing = goodToHaveExtracted
    .map(normalizeSkill)
    .filter((skill) => !candidateHasSkill(profile, baseResumeText, skill));

  // Prioritize student's verified skills: JD-matched skills first, remaining verified skills after
  const verifiedSkills = uniqueStrings([
    ...(profile.skills || []),
    ...(selectedResume?.skills || []),
    ...extractSkills(baseResumeText),
  ]);
  const matchedSet = new Set(matchedSkills.map(normalizeSkill));
  const orderedSkills = [...verifiedSkills].sort(
    (a, b) => Number(matchedSet.has(normalizeSkill(b))) - Number(matchedSet.has(normalizeSkill(a)))
  );

  const jdKeywords = uniqueStrings([...requiredSkills, ...goodToHaveExtracted]);
  const rankedProjects = rankRelevantProjects(profile.projects || [], jdKeywords);
  const rankedExperience = rankRelevantInternships(
    profile.internships || [],
    profile.experience || [],
    jdKeywords
  );

  let content = buildDeterministicResume({
    profile,
    baseResumeText,
    internship,
    orderedSkills,
    rankedProjects,
    rankedExperience,
    matchedSkills,
  });

  const aiSummary = await maybePolishSummaryWithAI({
    profile,
    internship,
    matchedSkills,
    rankedProjects,
  });
  if (aiSummary) {
    content = content.replace(/(SUMMARY\n)([\s\S]*?)(\n\n(?:TECHNICAL SKILLS|RELEVANT PROJECTS|EXPERIENCE|ACHIEVEMENTS|EDUCATION))/, `$1${aiSummary}$3`);
  }

  // Actionable, strictly truthful suggestions
  const suggestions = [];
  if (rankedProjects.length > 0 && rankedProjects[0].score > 0) {
    suggestions.push(
      `Lead with "${rankedProjects[0].item.title}" — it directly demonstrates ${rankedProjects[0].matched.map(prettySkill).join(', ')}.`
    );
  }
  if (matchedSkills.length > 0) {
    suggestions.push(
      `Highlight your verified matching skills (${matchedSkills.slice(0, 6).map(prettySkill).join(', ')}) near the top of your resume.`
    );
  }
  if (missingSkills.length > 0) {
    suggestions.push(
      `Missing JD keywords (${missingSkills.slice(0, 5).map(prettySkill).join(', ')}): do not add unverified skills; prepare talking points or a small demo if time permits.`
    );
  }
  if (goodToHaveMissing.length > 0) {
    suggestions.push(
      `Nice-to-have skills not yet on your profile: ${goodToHaveMissing.slice(0, 4).map(prettySkill).join(', ')}.`
    );
  }
  if (!suggestions.length) {
    suggestions.push('Retained all verified profile details tailored cleanly for this drive.');
  }

  const changeSummary = [
    matchedSkills.length
      ? `Prioritized ${matchedSkills.length} JD-matched skills (${matchedSkills.slice(0, 6).map(prettySkill).join(', ')}).`
      : 'Kept verified skills ordered without fabricating missing keywords.',
    rankedProjects[0]?.score > 0
      ? `Ranked "${rankedProjects[0].item.title}" first based on JD keyword alignment.`
      : 'Ordered existing projects and achievements without adding unverified claims.',
  ];

  return {
    baseResumeId: selectedResume?._id || '',
    baseResumeLabel: selectedResume?.label || 'Active Resume',
    jdUsed: jdText,
    content,
    changeSummary,
    suggestions,
    relevantProjects: rankedProjects.filter((p) => p.score > 0).map((p) => p.item.title),
    relevantExperience: rankedExperience.filter((e) => e.score > 0).map((e) => e.entry.label),
    matchedSkills: matchedSkills.map(prettySkill),
    missingSkills: missingSkills.map(prettySkill),
    goodToHaveMissing: goodToHaveMissing.map(prettySkill),
    approved: false,
  };
}
