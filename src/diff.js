import { execFileSync } from 'node:child_process';
import parseDiff from 'parse-diff';

const MAX_CHUNK_LINES = 150; // keep each LLM call small

// Filter chain: each rule returns true if the file should be reviewed
const filters = [
  (f) => !f.deleted,
  (f) => !/(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(f.to),
  (f) => !/(^|\/)(dist|build|node_modules|coverage)\//.test(f.to),
  (f) => !/\.(png|jpe?g|gif|svg|ico|pdf|lock|min\.js|map)$/.test(f.to),
];

export function getDiff(base = 'main') {
  // args array, no shell: `base` can't inject commands
  return execFileSync('git', ['diff', `${base}...HEAD`], {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
}

// Number each line so the LLM can point at it, and record
// which new-file lines GitHub will accept comments on
function formatHunk(hunk) {
  const valid = [];
  const lines = hunk.changes.map((c) => {
    const code = c.content.slice(1); // drop leading + / - / space
    if (c.type === 'add') {
      valid.push(c.ln);
      return `${c.ln} + ${code}`;
    }
    if (c.type === 'del') return `    - ${code}`;
    valid.push(c.ln2);
    return `${c.ln2}   ${code}`;
  });
  return { text: [hunk.content, ...lines].join('\n'), valid };
}

export function buildChunks(diffText) {
  const files = parseDiff(diffText).filter((f) => filters.every((rule) => rule(f)));
  const chunks = [];

  for (const file of files) {
    //
    let current = { file: file.to, parts: [], lineCount: 0, validLines: new Set() };

    for (const hunk of file.chunks) {
      const { text, valid } = formatHunk(hunk);
      const size = text.split('\n').length;

      if (current.lineCount > 0 && current.lineCount + size > MAX_CHUNK_LINES) {
        chunks.push(current);
        current = { file: file.to, parts: [], lineCount: 0, validLines: new Set() };
      }
      current.parts.push(text);
      current.lineCount += size;
      valid.forEach((ln) => current.validLines.add(ln));
    }
    if (current.lineCount > 0) chunks.push(current);
  }

  return chunks.map(({ file, parts, validLines }) => ({
    file,
    text: parts.join('\n'),
    validLines,
  }));
}