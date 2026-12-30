import pdfParse from 'pdf-parse';
import { extractSkills, summarizeText, sectionLines, uniqueStrings } from '../utils/text.js';
import { generateLocalText, generateEmbedding } from '../services/ollamaService.js';

function extractLinksFromText(text) {
  const urls = text.match(/https?:\/\/[^\s)>,]+|(?:github\.com|linkedin\.com\/in|leetcode\.com|hackerrank\.com)\/[^\s)>,]+/gi) || [];
  const normalizeUrl = (url) => (url.startsWith('http') ? url : `https://${url}`);

  const links = {
    github: '',
    leetcode: '',
    hackerrank: '',
    linkedin: '',
    portfolio: '',
  };

  for (const raw of urls) {
    const clean = normalizeUrl(raw.replace(/[.,;]+$/, ''));
    const lower = clean.toLowerCase();
    if (!links.github && lower.includes('github.com/')) {
      links.github = clean;
    } else if (!links.linkedin && lower.includes('linkedin.com/')) {
      links.linkedin = clean;
    } else if (!links.leetcode && lower.includes('leetcode.com/')) {
      links.leetcode = clean;
    } else if (!links.hackerrank && lower.includes('hackerrank.com/')) {
      links.hackerrank = clean;
    } else if (!links.portfolio && !lower.includes('gmail.com')) {
      links.portfolio = clean;
    }
  }

  return links;
}

function extractContactHints(text) {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/);
  return {
    email: emailMatch ? emailMatch[0].toLowerCase() : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
  };
}

function extractCategorizedSkills(text) {
  const skillsSection = text.match(/(?:^|\n)\s*(?:TECHNICAL\s+)?SKILLS\s*\n([\s\S]*?)(?:\n\s*(?:PROJECTS?|EXPERIENCE|INTERNSHIPS?|ACHIEVEMENTS?|EDUCATION|CERTIFICATIONS?)\b|$)/i);
  if (!skillsSection) return [];
  const lines = skillsSection[1].split('\n').map((l) => l.trim()).filter(Boolean);
  const tokens = [];
  for (const line of lines) {
    const withoutCat = line.includes(':') ? line.split(':').slice(1).join(':') : line;
    withoutCat.split(/[,|•·]+/).forEach((t) => {
      const clean = t.trim();
      if (clean && clean.length >= 1 && clean.length <= 40) {
        tokens.push(clean);
      }
    });
  }
  return uniqueStrings(tokens);
}

function extractSectionItems(text, headerPattern, nextHeadersPattern) {
  const regex = new RegExp(`(?:^|\\n)\\s*${headerPattern}\\s*\\n([\\s\\S]*?)(?:\\n\\s*(?:${nextHeadersPattern})\\b|$)`, 'i');
  const m = text.match(regex);
  if (!m) return [];
  return m[1]
    .split('\n')
    .map((l) => l.replace(/^[•*-]\s*/, '').trim())
    .filter((l) => l.length > 4)
    .slice(0, 10);
}

export async function extractTextFromPdfBuffer(pdfBuffer) {
  const input = Buffer.isBuffer(pdfBuffer) ? Uint8Array.from(pdfBuffer) : pdfBuffer;
  const data = await pdfParse(input);
  return String(data.text || '').trim();
}

export async function parseResume(pdfBuffer) {
  try {
    const resumeText = await extractTextFromPdfBuffer(pdfBuffer);

    if (!resumeText || resumeText.length < 30) {
      throw new Error('Resume text too short or empty');
    }

    // Extract profile data (known taxonomy + explicit SKILLS section tokens)
    const skills = uniqueStrings([
      ...extractSkills(resumeText),
      ...extractCategorizedSkills(resumeText),
    ]);
    const projects = sectionLines(resumeText, ['project', 'built', 'developed', 'implemented']);
    const experience = sectionLines(resumeText, ['experience', 'intern', 'worked']);
    const education = extractSectionItems(
      resumeText,
      'EDUCATION',
      'SKILLS|PROJECTS?|EXPERIENCE|INTERNSHIPS?|ACHIEVEMENTS?|CERTIFICATIONS?'
    );
    const fallbackEducation = education.length
      ? education
      : sectionLines(resumeText, ['education', 'university', 'college', 'school', 'degree', 'b.e', 'b.tech', 'cgpa']);

    const extractedLinks = extractLinksFromText(resumeText);
    const contactHints = extractContactHints(resumeText);

    // Generate summary
    let summary = summarizeText(resumeText, 220);
    if (!summary) {
      const aiSummary = await generateLocalText(`Summarize this resume in 1-2 sentences: ${resumeText.substring(0, 500)}`);
      summary = aiSummary || 'Professional resume';
    }

    // Generate embedding
    const embedding = await generateEmbedding(resumeText);

    return {
      resumeText,
      skills,
      projects,
      experience,
      education: fallbackEducation,
      extractedLinks,
      contactHints,
      summary,
      embedding,
    };
  } catch (err) {
    console.error('❌ Resume parsing error:', err.message);
    throw err;
  }
}

export default { parseResume, extractTextFromPdfBuffer };
