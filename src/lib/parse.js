// Shared by the Admin page (browser) and scripts/build-data.mjs (Node).
// Input: rows = array of arrays, first row = header (same as the Excel template).

const MCQ_TYPES = ['objective', 'multiple choice'];
const LETTERS = 'ABCDEF';

export const slugify = (s) =>
  String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parseRows(rows, subjectName) {
  const slug = slugify(subjectName);
  const header = (rows[0] || []).map((h) => String(h ?? '').trim().toLowerCase());
  const questions = [];
  const key = {};
  const errors = [];
  let skipped = 0;

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2; // Excel row number
    const r = {};
    header.forEach((h, c) => (r[h] = cells[c]));
    const text = String(r.question ?? '').trim();
    if (!text) return;

    const type = String(r.type ?? '').trim().toLowerCase();
    if (!MCQ_TYPES.includes(type)) { skipped++; return; } // Short/Long answer etc. are ignored

    const options = [1, 2, 3, 4, 5, 6]
      .map((n) => r['option' + n])
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => String(v).trim());
    if (options.length < 2) return errors.push(`Row ${line}: needs at least 2 options`);

    const answer = String(r.correctanswer ?? '')
      .toUpperCase().split(/[^A-F]+/).filter(Boolean)
      .filter((v, idx, a) => a.indexOf(v) === idx).sort();
    if (!answer.length) return errors.push(`Row ${line}: CorrectAnswer is empty`);
    if (answer.some((a) => LETTERS.indexOf(a) >= options.length))
      return errors.push(`Row ${line}: CorrectAnswer "${answer}" points to a missing option`);
    const multi = type === 'multiple choice';
    if (!multi && answer.length > 1)
      return errors.push(`Row ${line}: "Objective" allows only one correct answer (use type "Multiple Choice")`);

    const id = `${slug}-${questions.length + 1}`;
    const marks = Number(r.marks) > 0 ? Number(r.marks) : 1;
    questions.push({
      id, q: text, options, multi, marks,
      ...(r.difficulty ? { difficulty: String(r.difficulty) } : {}),
      ...((r.topic ?? r.tag) ? { tag: String(r.topic ?? r.tag).trim() } : {}),
    });
    key[id] = { answer, ...(r.explanation ? { explanation: String(r.explanation) } : {}) };
  });

  const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
  const topics = [...new Set(questions.map((question) => question.tag || 'General'))];
  return {
    slug, errors, skipped,
    // Public file: NO answers inside
    quiz: { name: subjectName, topics, questions },
    key,
    meta: { slug, name: subjectName, count: questions.length, totalMarks },
  };
}

export function mergeSubjects(list, meta) {
  const rest = list.filter((s) => s.slug !== meta.slug);
  return [...rest, meta].sort((a, b) => a.name.localeCompare(b.name));
}
export function mergeQuizData(existingQuiz, existingKey, incoming) {
  const questions = (existingQuiz?.questions || []).map((q) => ({ ...q }));
  const key = { ...(existingKey || {}) };
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const fingerprint = (question) => JSON.stringify([
    normalize(question.tag || 'General'),
    normalize(question.q),
    (question.options || []).map(normalize),
  ]);
  const seen = new Map(questions.map((question) => [fingerprint(question), question.id]));
  const usedIds = new Set(questions.map((question) => question.id));
  let nextId = questions.reduce((max, question) => {
    const match = String(question.id || '').match(new RegExp(`^${incoming.slug}-(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
  let addedCount = 0;
  let skippedCount = 0;
  const duplicates = [];

  incoming.quiz.questions.forEach((question) => {
    const signature = fingerprint(question);
    if (seen.has(signature)) {
      skippedCount += 1;
      duplicates.push({
        id: question.id,
        topic: question.tag || 'General',
        question: question.q,
        duplicateOf: seen.get(signature),
      });
      return;
    }

    let id = `${incoming.slug}-${nextId++}`;
    while (usedIds.has(id)) id = `${incoming.slug}-${nextId++}`;
    usedIds.add(id);
    seen.set(signature, id);
    questions.push({ ...question, id });
    key[id] = incoming.key[question.id];
    addedCount += 1;
  });

  const totalMarks = questions.reduce((sum, question) => sum + question.marks, 0);
  const topics = [...new Set([
    ...(existingQuiz?.topics || []),
    ...questions.map((question) => question.tag || 'General'),
    ...(incoming.quiz.topics || []),
  ])];
  return {
    quiz: { name: incoming.quiz.name, topics, questions },
    key,
    addedCount,
    skippedCount,
    duplicates,
    meta: { ...incoming.meta, count: questions.length, totalMarks },
  };
}
