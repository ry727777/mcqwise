import { useEffect, useState } from 'react';
import { readSheet } from 'read-excel-file/browser';
import { parseRows } from '../lib/parse.js';
import { ADMIN_HASH } from '../config.js';
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); URL.revokeObjectURL(a.href); }
export default function Admin() {
  const [authed, setAuthed] = useState(false); const [pw, setPw] = useState(''); const [subject, setSubject] = useState('C Language'); const [out, setOut] = useState(null); const [msg, setMsg] = useState(''); const [successMsg, setSuccessMsg] = useState(''); const [previewOpen, setPreviewOpen] = useState(false); const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (!successMsg) return undefined;
    const timeoutId = window.setTimeout(() => setSuccessMsg(''), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [successMsg]);
  const topicSummary = out?.quiz.questions.reduce((topics, question) => { const name = question.tag || 'General'; topics[name] = (topics[name] || 0) + 1; return topics; }, {});
  async function login(e) { e.preventDefault(); if ((await sha(pw)) === ADMIN_HASH) { setMsg(''); setAuthed(true); } else setMsg('Wrong password'); }
  async function onFile(e) { const f = e.target.files[0]; if (!f) return; try { const rows = await readSheet(f); setOut(parseRows(rows, subject.trim() || 'Untitled')); setMsg(''); } catch { setOut(null); setMsg('Could not read this file. Use the .xlsx template.'); } }
  async function addQuestions() {
    setAdding(true);
    setSuccessMsg('');
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8787';
      const response = await fetch(`${apiUrl}/api/admin/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-password': pw },
        body: JSON.stringify(out),
      });
      const result = await response.json();
      if (response.status === 401) {
        setAuthed(false);
        setPw('');
        setMsg('The backend rejected this password. Sign in again; if this continues, make sure the frontend and backend use the same admin password.');
        return;
      }
      if (response.status === 409 && result.duplicates?.length) {
        const details = result.duplicates
          .map((duplicate) => `Topic: ${duplicate.topic}\n${duplicate.question}`)
          .join('\n\n');
        window.alert(`Duplicate question${result.duplicates.length === 1 ? '' : 's'} found. Nothing was added.\n\n${details}`);
        return;
      }
      if (!response.ok) throw new Error(result.error || 'Could not add questions');
      setOut({ ...out, meta: result.meta });
      setPreviewOpen(false);
      setMsg('');
      setSuccessMsg(`${result.addedCount} question${result.addedCount === 1 ? '' : 's'} added successfully to ${out.meta.name}.`);
    } catch (error) {
      setMsg(error.message || 'Could not connect to the backend.');
    } finally {
      setAdding(false);
    }
  }
  if (!authed) return <form className="box" onSubmit={login}><h2>Admin login</h2><input type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus /><button className="btn">Login</button>{msg && <p className="err">{msg}</p>}</form>;
  return <div className="box">{successMsg && <div className="success-toast" role="status" aria-live="polite"><span className="success-check" aria-hidden="true">✓</span><span>{successMsg}</span></div>}<h2>Upload questions</h2><p className="hint">Enter the subject name below. Each question’s topic comes from the <b>Topic</b> or <b>Tag</b> column in the spreadsheet.</p><a className="btn template-download" href="templates/mcq-question-template.xlsx" download="mcq-question-template.xlsx">Download sample MCQ template</a><label>Subject name</label><input value={subject} onChange={(e) => { setSubject(e.target.value); setOut(null); }} /><label>Excel file (.xlsx, one question per row)</label><input type="file" accept=".xlsx" onChange={onFile} />{msg && <p className="hint">{msg}</p>}{out && <>{topicSummary && <p className="hint">Topics: {Object.entries(topicSummary).map(([topic, count]) => `${topic} (${count})`).join(' · ')}</p>}<p>✅ <b>{out.meta.count}</b> MCQs found ({out.meta.totalMarks} marks) · {out.skipped} non-MCQ rows ignored</p>{out.errors.length > 0 && <ul className="err">{out.errors.map((x) => <li key={x}>{x}</li>)}</ul>}<button className="btn" disabled={out.errors.length > 0 || !out.meta.count} onClick={() => setPreviewOpen(true)}>SUBMIT</button><p className="hint">Review every question before adding it to the selected subject and topic.</p>{previewOpen && <div className="modal-backdrop" onClick={() => setPreviewOpen(false)}><section className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}><div className="modal-head"><div><h2>Preview questions</h2><p className="hint">{out.meta.name} · {out.meta.count} questions · {out.meta.totalMarks} marks</p></div><button className="modal-close" onClick={() => setPreviewOpen(false)}>×</button></div><div className="preview-list">{out.quiz.questions.map((q, index) => <article className="preview-question" key={q.id}><div className="qh"><b>Q{index + 1}.</b><span className="pill">{q.marks} mark{q.marks > 1 ? 's' : ''}</span>{q.tag && <span className="pill alt">{q.tag}</span>}</div><div className="qt">{q.q}</div><ol type="A">{q.options.map((option, optionIndex) => <li key={optionIndex}>{option}</li>)}</ol></article>)}</div><div className="modal-actions"><button className="btn" disabled={adding} onClick={addQuestions}>{adding ? 'Adding…' : 'Add Questions'}</button><button className="btn secondary" onClick={() => setPreviewOpen(false)}>Cancel</button></div></section></div>}</>}<p><a href="#/" onClick={() => { setPw(''); setAuthed(false); }}>Logout</a></p></div>;
}
