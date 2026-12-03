import { useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { parseRows, mergeSubjects, mergeQuizData } from '../lib/parse.js';
import { ADMIN_HASH } from '../config.js';

const sha = async (s) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0')).join('');

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

export default function Admin() {
  const [authed, setAuthed] = useState(sessionStorage.getItem('adm') === '1');
  const [pw, setPw] = useState('');
  const [subject, setSubject] = useState('C Language');
  const [out, setOut] = useState(null);
  const [msg, setMsg] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const topicSummary = out?.quiz.questions.reduce((topics, question) => {
    const name = question.tag || 'General';
    topics[name] = (topics[name] || 0) + 1;
    return topics;
  }, {});

  async function login(e) {
    e.preventDefault();
    if ((await sha(pw)) === ADMIN_HASH) { sessionStorage.setItem('adm', '1'); setAuthed(true); }
    else setMsg('Wrong password');
  }

  async function onFile(e) {
    const f = e.target.files[0]; if (!f) return;
    try {
      const rows = await readSheet(f);
      setOut(parseRows(rows, subject.trim() || 'Untitled')); setMsg('');
    } catch { setOut(null); setMsg('Could not read this file. Use the .xlsx template.'); }
  }

  async function publish() {
    let list = [];
    try { list = await fetch('data/subjects.json').then((r) => r.json()); } catch {}
    download(`${out.slug}.json`, JSON.stringify(out.quiz));
    setTimeout(() => download(`${out.slug}.key.json`, JSON.stringify(out.key)), 300);
    setTimeout(() => download('subjects.json', JSON.stringify(mergeSubjects(list, out.meta), null, 1)), 600);
  }

  if (!authed)
    return (
      <form className="box" onSubmit={login}>
        <h2>Admin login</h2>
        <input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        <button className="btn">Login</button>{msg && <p className="err">{msg}</p>}
      </form>
    );

  return (
    <div className="box">
      <h2>Upload questions</h2>
      <p className="hint">Enter the subject name below. Each question’s topic comes from the <b>Topic</b> or <b>Tag</b> column in the spreadsheet.</p>
      <a className="btn template-download" href="templates/mcq-question-template.xlsx" download="mcq-question-template.xlsx">Download sample MCQ template</a>
      <label>Subject name</label>
      <input value={subject} onChange={(e) => { setSubject(e.target.value); setOut(null); }} />
      <label>Excel file (.xlsx, one question per row)</label>
      <input type="file" accept=".xlsx" onChange={onFile} />
      {msg && <p className="err">{msg}</p>}
      {out && (
        <>
          {topicSummary && <p className="hint">Topics: {Object.entries(topicSummary).map(([topic, count]) => `${topic} (${count})`).join(' · ')}</p>}
          <p>✅ <b>{out.meta.count}</b> MCQs found ({out.meta.totalMarks} marks) · {out.skipped} non-MCQ rows ignored</p>
          {out.errors.length > 0 && <ul className="err">{out.errors.map((x) => <li key={x}>{x}</li>)}</ul>}
          <button className="btn" disabled={out.errors.length > 0 || !out.meta.count} onClick={publish}>Generate data files</button>
          <p className="hint">Your browser downloads <code>{out.slug}.json</code>, <code>{out.slug}.key.json</code> and <code>subjects.json</code>.
            Copy all three into <code>public/data/</code> (replace old ones) and redeploy. Students never see the answers until they submit.</p>
        </>
      )}
      <p><a href="#/" onClick={() => sessionStorage.removeItem('adm')}>Logout</a></p>
    </div>
  );
}
