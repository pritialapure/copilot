// Dependency-free PDF generator for structured plain-text resume documents.

const SECTION_HEADINGS = new Set([
  'SUMMARY',
  'TECHNICAL SKILLS',
  'SKILLS',
  'RELEVANT PROJECTS',
  'PROJECTS',
  'EXPERIENCE & INTERNSHIPS',
  'EXPERIENCE',
  'ACHIEVEMENTS',
  'EDUCATION',
  'CERTIFICATIONS',
  'BASE RESUME CONTENT',
]);

function escapePdfText(text) {
  return String(text)
    .replace(/[^\x20-\x7e\n\r\t]/g, '-')
    .replace(/[\\()]/g, '\\$&')
    .replace(/[\r\t]/g, ' ');
}

function wrapLine(line, maxChars) {
  if (!line) return [''];
  const words = String(line).split(/\s+/);
  const result = [];
  let current = '';
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) result.push(current);
      for (let i = 0; i < word.length; i += maxChars) {
        result.push(word.slice(i, i + maxChars));
      }
      current = '';
    } else if (`${current} ${word}`.trim().length > maxChars) {
      result.push(current);
      current = word;
    } else {
      current = `${current} ${word}`.trim();
    }
  }
  if (current || !result.length) result.push(current);
  return result;
}

export function textToPdf(text, options = {}) {
  const maxChars = options.maxChars || 88;
  const perPage = options.linesPerPage || 46;
  const rawLines = String(text || '').split(/\r?\n/);

  const styledLines = [];
  rawLines.forEach((line, idx) => {
    const trimmed = line.trim();
    const isNameHeader = idx === 0 && trimmed.length > 0;
    const isSectionHeading = SECTION_HEADINGS.has(trimmed.toUpperCase());
    if (isNameHeader) {
      wrapLine(trimmed, 65).forEach((w) => styledLines.push({ text: w, font: '/F2', size: 14 }));
    } else if (isSectionHeading) {
      styledLines.push({ text: trimmed, font: '/F2', size: 11 });
    } else {
      wrapLine(line, maxChars).forEach((w) => styledLines.push({ text: w, font: '/F1', size: 10 }));
    }
  });

  const pages = [];
  for (let i = 0; i < styledLines.length; i += perPage) {
    pages.push(styledLines.slice(i, i + perPage));
  }
  if (!pages.length) pages.push([{ text: '', font: '/F1', size: 10 }]);

  // Object 1: Catalog, Object 2: Pages, Object 3: Helvetica, Object 4: Helvetica-Bold
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '', ''];
  const pageIds = pages.map((_, i) => 5 + i * 2);
  objects[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[2] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

  pages.forEach((page) => {
    const commands = [
      'BT',
      '50 755 Td',
      '14 TL',
      ...page.flatMap((entry, i) => [
        `${entry.font} ${entry.size} Tf`,
        `(${escapePdfText(entry.text)}) Tj`,
        ...(i < page.length - 1 ? ['T*'] : []),
      ]),
      'ET',
    ].join('\n');
    const contentId = objects.length + 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /MediaBox [0 0 612 792] /Contents ${contentId} 0 R >>`
    );
    objects.push(`<< /Length ${Buffer.byteLength(commands, 'latin1')} >>\nstream\n${commands}\nendstream`);
  });

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const start = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;

  return Buffer.from(pdf, 'latin1');
}
