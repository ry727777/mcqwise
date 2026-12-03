// Usage: node scripts/build-data.mjs data-source/c-language.xlsx "C Language"
import fs from 'node:fs';
import path from 'node:path';
import { readSheet } from 'read-excel-file/node';
import { parseRows, mergeSubjects } from '../src/lib/parse.js';

const [file, subject] = process.argv.slice(2);
if (!file || !subject) { console.log('Usage: node scripts/build-data.mjs <file.xlsx> "<Subject name>"'); process.exit(1); }

const rows = await readSheet(file);
const out = parseRows(rows, subject);
if (out.errors.length) { console.error('Fix these rows first:\n' + out.errors.join('\n')); process.exit(1); }

const dir = path.resolve('public/data');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(`${dir}/${out.slug}.json`, JSON.stringify(out.quiz));
fs.writeFileSync(`${dir}/${out.slug}.key.json`, JSON.stringify(out.key));
const idx = `${dir}/subjects.json`;
const list = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
fs.writeFileSync(idx, JSON.stringify(mergeSubjects(list, out.meta), null, 1));
console.log(`✔ ${out.meta.count} questions (${out.meta.totalMarks} marks) → public/data/${out.slug}.json  (skipped non-MCQ rows: ${out.skipped})`);