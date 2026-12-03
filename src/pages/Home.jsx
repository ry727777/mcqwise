import { useEffect, useState } from 'react';

export default function Home() {
  const [subjects, setSubjects] = useState(null);
  useEffect(() => {
    fetch('data/subjects.json').then((r) => r.json()).then(setSubjects).catch(() => setSubjects([]));
  }, []);

  const totalQuestions = subjects?.reduce((total, subject) => total + subject.count, 0) || 0;
  const firstSubject = subjects?.[0];

  return <>
    <section className="hero home-hero">
      <div className="hero-content">
        <span className="eyebrow"><span className="eyebrow-dot" /> PRACTICE BUILDS PROGRESS</span>
        <h1>Practice. Submit.<br /><span>Learn.</span></h1>
        <p>Build confidence one question at a time. Choose a subject, test what you know, and learn from every answer.</p>
        <div className="hero-actions">
          <a className="button button-primary" href={firstSubject ? `#/topics/${firstSubject.slug}` : '#/'}>Start practicing <span aria-hidden="true">&#8594;</span></a>
          <button className="button button-secondary" type="button" onClick={() => document.getElementById('subjects')?.scrollIntoView()}>Browse topics</button>
        </div>
        <div className="hero-stats" aria-label="Practice library statistics">
          <span><b>{totalQuestions}</b> questions</span><i />
          <span><b>{subjects?.length || 0}</b> subjects</span><i />
          <span>Instant feedback</span>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="editor-window">
          <div className="editor-chrome"><span className="editor-dots"><i /><i /><i /></span><span>practice.c</span><span className="editor-ready">READY</span></div>
          <div className="editor-body">
            <div className="editor-gutter">01<br />02<br />03<br />04<br />05<br />06</div>
            <pre><code><span className="syntax-purple">int</span> score = <span className="syntax-green">0</span>;{'\n'}<span className="syntax-purple">if</span> (answer_is_correct) {'{'}{'\n'}  score += <span className="syntax-green">1</span>;{'\n'}  <span className="syntax-comment">// keep going</span>{'\n'}{'}'}</code></pre>
          </div>
          <div className="editor-status"><span><i /> Question checked</span><b>&#10003; Correct</b></div>
        </div>
      </div>
    </section>
    <section className="library-section" id="subjects">
      <div className="section-heading"><div><span className="eyebrow">YOUR PRACTICE LIBRARY</span><h2>Choose a subject</h2><p>Pick up where you are, and keep building.</p></div><span className="section-count">{subjects?.length || 0} available</span></div>
      {!subjects ? <div className="empty-state"><b>Loading subjects...</b></div> : subjects.length === 0 ? <div className="empty-state"><b>No subjects yet</b><p>Check back soon for new practice sets.</p></div> : (
        <div className="grid subject-grid">
          {subjects.map((s) => (
            <a key={s.slug} className="card subject-card" href={`#/topics/${s.slug}`}>
              <div className="subject-card-top"><span className="icon-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12v16H7a2.5 2.5 0 0 0-2.5 2.5v-16Z"/><path d="M4.5 18.5A2.5 2.5 0 0 1 7 16h12M8 7h7M8 10h7"/></svg></span><span className="card-arrow" aria-hidden="true">&#8599;</span></div>
              <h3>{s.name}</h3>
              <div className="card-metrics"><span>{s.count} questions</span><span>{s.totalMarks} marks</span></div>
              <span className="card-link">Open subject <i aria-hidden="true">&#8594;</i></span>
            </a>
          ))}
          <div className="card coming-card"><span className="coming-plus">+</span><h3>More subjects</h3><p>New practice sets are on the way.</p><span className="coming-label">COMING SOON</span></div>
        </div>
      )}
    </section>
  </>;
}
