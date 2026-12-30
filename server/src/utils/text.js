export const knownSkills = [
  // Languages
  'python',
  'java',
  'c++',
  'c',
  'javascript',
  'typescript',
  'sql',
  'mysql',
  'postgresql',
  'mongodb',
  'redis',
  'html',
  'css',

  // Web & Backend
  'react',
  'next.js',
  'node.js',
  'express',
  'tailwindcss',
  'rest api',
  'rest apis',
  'microservices',
  'graphql',
  'fastapi',
  'flask',
  'django',
  'spring boot',
  'webhooks',
  'gradio',

  // AI / ML / GenAI / RAG / Agents
  'llms',
  'llm',
  'generative ai',
  'gemini',
  'gemini api',
  'mistral ai',
  'openai api',
  'prompt engineering',
  'langchain',
  'langgraph',
  'rag',
  'retrieval-augmented generation',
  'hugging face',
  'transformers',
  'transformer architecture',
  'embeddings',
  'semantic search',
  'chromadb',
  'bm25',
  'nlp',
  'machine learning',
  'deep learning',
  'scikit-learn',
  'pytorch',
  'tensorflow',
  'ai agents',
  'agentic workflows',
  'mcp',
  'n8n',
  'tool calling',
  'serpapi',

  // Cloud, DevOps & Engineering
  'git',
  'github',
  'docker',
  'kubernetes',
  'aws',
  'gcp',
  'linux',
  'ci/cd',
  'postman',
  'agile',
  'sdlc',
  'jest',
  'webpack',

  // Core CS & Soft Skills
  'data structures',
  'algorithms',
  'oop',
  'dbms',
  'operating systems',
  'computer networks',
  'problem solving',
  'communication',
  'teamwork',
  'leadership',
];

const SHORT_OR_SYMBOL_SKILLS = new Set([
  'c',
  'c++',
  'r',
  'go',
  'git',
  'sql',
  'aws',
  'gcp',
  'rag',
  'mcp',
  'n8n',
  'llm',
  'llms',
  'nlp',
  'oop',
  'dbms',
  'html',
  'css',
  'bm25',
  'sdlc',
]);

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hasSkillMention(text, skill) {
  if (!text || !skill) return false;
  const lowerText = String(text).toLowerCase();
  const normalized = normalizeSkill(skill);
  if (!normalized) return false;

  if (normalized === 'c++') {
    return /(?:^|[^a-z0-9])c\+\+(?:$|[^a-z0-9])/i.test(lowerText);
  }
  if (normalized === 'ci/cd') {
    return /\bci\s*\/\s*cd\b/i.test(lowerText);
  }
  if (SHORT_OR_SYMBOL_SKILLS.has(normalized) || normalized.length <= 4) {
    const pattern = new RegExp(`(?:^|[^a-z0-9+#.])${escapeRegex(normalized)}(?:$|[^a-z0-9+#])`, 'i');
    return pattern.test(lowerText);
  }
  return lowerText.includes(normalized);
}

export function normalizeSkill(skill) {
  return String(skill || '').toLowerCase().trim();
}

export function uniqueStrings(arr) {
  return [...new Set(arr.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean))];
}

export function extractSkills(text) {
  if (!text) return [];
  const found = knownSkills.filter((skill) => hasSkillMention(text, skill));
  return uniqueStrings(found);
}

export function summarizeText(text, maxLength = 220) {
  if (!text) return '';
  const trimmed = text.trim().substring(0, maxLength);
  return trimmed.endsWith('.') ? trimmed : `${trimmed}...`;
}

export function parseListInput(input) {
  if (typeof input === 'string') {
    return input
      .split(/[,|;]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (Array.isArray(input)) {
    return input.map((item) => String(item).trim()).filter(Boolean);
  }
  return [];
}

export function sectionLines(text, labels = []) {
  if (!text) return [];
  const lines = text.split('\n').filter((line) => line.trim().length > 4);
  if (labels.length === 0) return lines.slice(0, 8);

  const result = [];
  const lowerLabels = labels.map((l) => l.toLowerCase());
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lowerLabels.some((label) => lower.includes(label))) {
      result.push(line.trim());
      if (result.length >= 8) break;
    }
  }
  return result;
}

export default {
  knownSkills,
  hasSkillMention,
  normalizeSkill,
  uniqueStrings,
  extractSkills,
  summarizeText,
  parseListInput,
  sectionLines,
};
