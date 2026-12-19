import { getDiff, buildChunks } from './diff.js';

const base = process.argv[2] ?? 'main';
const chunks = buildChunks(getDiff(base));

console.log(`${chunks.length} chunk(s)\n`);
for (const c of chunks) {
  console.log(`=== ${c.file}  (${c.validLines.size} commentable lines)`);
  console.log(c.text, '\n');
}