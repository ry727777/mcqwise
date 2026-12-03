import 'node:process';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { mergeQuizData, mergeSubjects, slugify } from '../src/lib/parse.js';

const app = express();
const port = Number(process.env.PORT || 8787);
const dataDir = path.resolve('public/data');
const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9';

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || true }));
app.use(express.json({ limit: '5mb' }));

function isAdmin(req) {
  const password = req.get('x-admin-password') || '';
  const hash = crypto.createHash('sha256').update(password).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(adminPasswordHash));
}

async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(path.join(dataDir, file), 'utf8')); } catch { return fallback; }
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/admin/questions', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Invalid admin password' });
  const subjectFilter = String(req.query.subject || '').trim();
  const questionName = String(req.query.question ?? req.query.Question ?? '').trim();
  if (!questionName) return res.status(400).json({ error: 'Query parameter "question" is required' });
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const topicFilter = normalize(req.query.topic);
  const questionFilter = normalize(questionName);
  const slug = subjectFilter ? slugify(subjectFilter) : null;
  if (subjectFilter && !slug) return res.status(400).json({ error: 'Invalid subject name' });

  try {
    const subjects = slug
      ? [{ slug, name: subjectFilter }]
      : await readJson('subjects.json', []);
    const candidates = [];
    for (const subject of subjects) {
      const quiz = await readJson(`${subject.slug}.json`, null);
      if (!quiz || !Array.isArray(quiz.questions)) continue;
      for (const question of quiz.questions) {
        if (topicFilter && normalize(question.tag || 'General') !== topicFilter) continue;
        candidates.push({
          id: question.id,
          subject: quiz.name,
          section: quiz.name,
          slug: subject.slug,
          topic: question.tag?.trim() || 'General',
          question: question.q,
          options: question.options,
        });
      }
    }

    const exactMatches = candidates.filter((question) => normalize(question.question) === questionFilter);
    const questions = exactMatches.length
      ? exactMatches
      : candidates.filter((question) => normalize(question.question).includes(questionFilter));

    const groups = new Map();
    for (const question of questions) {
      const signature = JSON.stringify([
        normalize(question.section),
        normalize(question.topic),
        normalize(question.question),
        (question.options || []).map(normalize),
      ]);
      const group = groups.get(signature) || [];
      group.push(question);
      groups.set(signature, group);
    }
    const duplicateGroups = [...groups.values()]
      .filter((group) => group.length > 1)
      .map((group) => ({
        subject: group[0].subject,
        section: group[0].section,
        topic: group[0].topic,
        question: group[0].question,
        questionIds: group.map((question) => question.id),
      }));
    const matchedSubjects = [...new Map(questions.map((question) => [
      question.slug,
      { slug: question.slug, subject: question.subject, section: question.section },
    ])).values()];
    const singleSubject = matchedSubjects.length === 1 ? matchedSubjects[0] : null;

    return res.json({
      ok: true,
      subject: singleSubject?.subject || (slug ? subjectFilter : null),
      section: singleSubject?.section || (slug ? subjectFilter : null),
      subjects: matchedSubjects,
      questionName,
      count: questions.length,
      questions,
      duplicateGroups,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not read question data' });
  }
});

app.post('/api/admin/questions', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Invalid admin password' });
  const incoming = req.body;
  if (!incoming?.slug || !incoming?.quiz?.questions || !incoming?.key || !incoming?.meta) return res.status(400).json({ error: 'Invalid question payload' });
  if (!/^[a-z0-9-]+$/.test(incoming.slug)) return res.status(400).json({ error: 'Invalid subject slug' });

  try {
    await fs.mkdir(dataDir, { recursive: true });
    const existingQuiz = await readJson(`${incoming.slug}.json`, null);
    const existingKey = await readJson(`${incoming.slug}.key.json`, null);
    const subjects = await readJson('subjects.json', []);
    const merged = mergeQuizData(existingQuiz, existingKey, incoming);
    if (merged.duplicates.length) {
      return res.status(409).json({
        error: 'Duplicate questions found. No questions were added.',
        duplicates: merged.duplicates,
      });
    }
    await fs.writeFile(path.join(dataDir, `${incoming.slug}.json`), JSON.stringify(merged.quiz, null, 1));
    await fs.writeFile(path.join(dataDir, `${incoming.slug}.key.json`), JSON.stringify(merged.key, null, 1));
    await fs.writeFile(path.join(dataDir, 'subjects.json'), JSON.stringify(mergeSubjects(subjects, merged.meta), null, 1));
    return res.json({
      ok: true,
      meta: merged.meta,
      addedCount: merged.addedCount,
      skippedCount: merged.skippedCount,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not update question data' });
  }
});

app.delete('/api/admin/questions/:slug/:id', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Invalid admin password' });
  const { slug, id } = req.params;
  if (!/^[a-z0-9-]+$/.test(slug)) return res.status(400).json({ error: 'Invalid subject slug' });

  try {
    const quiz = await readJson(`${slug}.json`, null);
    const key = await readJson(`${slug}.key.json`, null);
    if (!quiz || !Array.isArray(quiz.questions) || !key) {
      return res.status(404).json({ error: 'Subject data not found' });
    }

    const questionIndex = quiz.questions.findIndex((question) => question.id === id);
    if (questionIndex === -1) return res.status(404).json({ error: 'Question not found' });

    quiz.topics = [...new Set([
      ...(quiz.topics || []),
      ...quiz.questions.map((question) => question.tag?.trim() || 'General'),
    ])];
    const [deleted] = quiz.questions.splice(questionIndex, 1);
    delete key[id];
    const totalMarks = quiz.questions.reduce((sum, question) => sum + (Number(question.marks) || 0), 0);
    const subjects = await readJson('subjects.json', []);
    const meta = {
      slug,
      name: quiz.name,
      count: quiz.questions.length,
      totalMarks,
    };

    await fs.writeFile(path.join(dataDir, `${slug}.json`), JSON.stringify(quiz, null, 1));
    await fs.writeFile(path.join(dataDir, `${slug}.key.json`), JSON.stringify(key, null, 1));
    await fs.writeFile(path.join(dataDir, 'subjects.json'), JSON.stringify(mergeSubjects(subjects, meta), null, 1));
    return res.json({ ok: true, deleted: { id, question: deleted.q }, meta });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not delete question data' });
  }
});

app.delete('/api/admin/questions/topic', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Invalid admin password' });
  const { subject, topic } = req.body || {};
  if (!subject || !topic) {
    return res.status(400).json({ error: 'Payload must include subject and topic' });
  }

  const slug = slugify(subject);
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const topicName = String(topic).trim();
  if (!slug || !normalize(topicName)) return res.status(400).json({ error: 'Invalid subject or topic' });

  try {
    const quiz = await readJson(`${slug}.json`, null);
    const key = await readJson(`${slug}.key.json`, null);
    if (!quiz || !Array.isArray(quiz.questions) || !key) {
      return res.status(404).json({ error: 'Subject data not found' });
    }

    const topics = [...new Set([
      ...(quiz.topics || []),
      ...quiz.questions.map((question) => question.tag?.trim() || 'General'),
    ])];
    const deletedQuestions = quiz.questions.filter((question) =>
      normalize(question.tag || 'General') === normalize(topicName),
    );
    if (!deletedQuestions.length) {
      return res.status(404).json({ error: 'No questions found for that subject and topic' });
    }

    const deletedIds = new Set(deletedQuestions.map((question) => question.id));
    quiz.questions = quiz.questions.filter((question) => !deletedIds.has(question.id));
    quiz.topics = topics;
    for (const id of deletedIds) delete key[id];

    const totalMarks = quiz.questions.reduce((sum, question) => sum + (Number(question.marks) || 0), 0);
    const subjects = await readJson('subjects.json', []);
    const meta = { slug, name: quiz.name, count: quiz.questions.length, totalMarks };

    await fs.writeFile(path.join(dataDir, `${slug}.json`), JSON.stringify(quiz, null, 1));
    await fs.writeFile(path.join(dataDir, `${slug}.key.json`), JSON.stringify(key, null, 1));
    await fs.writeFile(path.join(dataDir, 'subjects.json'), JSON.stringify(mergeSubjects(subjects, meta), null, 1));
    return res.json({
      ok: true,
      subject: quiz.name,
      topic: topicName,
      deletedCount: deletedQuestions.length,
      deletedIds: [...deletedIds],
      meta,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not delete topic questions' });
  }
});

app.delete('/api/admin/questions', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Invalid admin password' });
  const { subject, Topics: topic, Question: questionText } = req.body || {};
  const questionId = req.body?.QuestionId ?? req.body?.questionId ?? req.body?.id;
  if (!subject || !topic || !questionText) {
    return res.status(400).json({ error: 'Payload must include subject, Topics, and Question' });
  }

  const slug = slugify(subject);
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  const query = normalize(questionText);
  if (!slug || !query) return res.status(400).json({ error: 'Subject and non-empty Question text are required' });
  try {
    const quiz = await readJson(`${slug}.json`, null);
    const key = await readJson(`${slug}.key.json`, null);
    if (!quiz || !Array.isArray(quiz.questions) || !key) {
      return res.status(404).json({ error: 'Subject data not found' });
    }

    const inTopic = quiz.questions
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => normalize(item.tag || 'General') === normalize(topic));
    let matches = inTopic.filter(({ item }) => normalize(item.q) === query);
    if (!matches.length) matches = inTopic.filter(({ item }) => normalize(item.q).includes(query));
    if (!matches.length) return res.status(404).json({ error: 'Question not found in that subject and topic' });
    if (questionId) {
      matches = matches.filter(({ item }) => item.id === String(questionId));
      if (!matches.length) {
        return res.status(404).json({ error: 'Question text did not match the provided QuestionId in that topic' });
      }
    }
    if (matches.length > 1) {
      return res.status(409).json({
        error: 'Question text matches multiple questions in that topic. Send more of the question text.',
        matches: matches.map(({ item }) => ({ id: item.id, question: item.q })),
      });
    }

    quiz.topics = [...new Set([
      ...(quiz.topics || []),
      ...quiz.questions.map((item) => item.tag?.trim() || 'General'),
    ])];
    const [{ index: questionIndex }] = matches;
    const [deleted] = quiz.questions.splice(questionIndex, 1);
    delete key[deleted.id];
    const totalMarks = quiz.questions.reduce((sum, item) => sum + (Number(item.marks) || 0), 0);
    const subjects = await readJson('subjects.json', []);
    const meta = { slug, name: quiz.name, count: quiz.questions.length, totalMarks };

    await fs.writeFile(path.join(dataDir, `${slug}.json`), JSON.stringify(quiz, null, 1));
    await fs.writeFile(path.join(dataDir, `${slug}.key.json`), JSON.stringify(key, null, 1));
    await fs.writeFile(path.join(dataDir, 'subjects.json'), JSON.stringify(mergeSubjects(subjects, meta), null, 1));
    return res.json({ ok: true, deleted: { id: deleted.id, question: deleted.q, topic: deleted.tag || 'General' }, meta });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not delete question data' });
  }
});

app.listen(port, () => console.log(`BitWise backend listening on http://localhost:${port}`));
