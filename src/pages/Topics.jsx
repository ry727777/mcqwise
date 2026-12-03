import { useEffect, useState } from 'react';

export default function Topics({ slug }) {
  const [quiz, setQuiz] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    fetch(`data/${slug}.json`).then((r) => { if (!r.ok) throw 0; return r.json(); })
      .then(setQuiz).catch(() => setError(true));
  }, [slug]);

  if (error) return <div className="empty-state"><b>Subject not found</b><a className="button button-secondary" href="#/">Go back</a></div>;
  if (!quiz) return <p className="loading-state">Loading topics...</p>;
  const topics = new Map((quiz.topics || []).map((name) => [name, { count: 0, marks: 0 }]));
  for (const q of quiz.questions) {
    const name = q.tag?.trim() || 'General';
    const item = topics.get(name) || { count: 0, marks: 0 };
    item.count += 1;
    item.marks += q.marks;
    topics.set(name, item);
  }

  return <>
    <a className="back-link" href="#/">&#8592; All subjects</a>
    <section className="page-hero topic-hero">
      <span className="eyebrow">SUBJECT</span>
      <h1>{quiz.name}</h1>
      <p>Choose a topic to focus your practice.</p>
    </section>
    <div className="section-heading compact-heading"><div><h2>Explore topics</h2><p>{topics.size} topic{topics.size === 1 ? '' : 's'} available</p></div></div>
    <div className="grid topic-grid">
      {[...topics].map(([name, stats]) => stats.count ? (
        <a key={name} className="card topic-card" href={`#/quiz/${slug}?topic=${encodeURIComponent(name)}`}>
          <div className="topic-card-top"><span className="icon-badge topic-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5h14v14H5z"/><path d="M9 9h6M9 12h6M9 15h3"/></svg></span><span className="topic-count">{stats.count} questions</span></div>
          <h3>{name}</h3>
          <p className="topic-meta">{stats.count} questions <i /> {stats.marks} marks</p>
          <span className="card-link">Practice topic <i aria-hidden="true">&#8594;</i></span>
        </a>
      ) : (
        <div key={name} className="card topic-card topic-empty" aria-disabled="true">
          <div className="topic-card-top"><span className="icon-badge topic-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5h14v14H5z"/><path d="M9 9h6M9 12h6M9 15h3"/></svg></span><span className="topic-count">0 questions</span></div>
          <h3>{name}</h3>
          <p className="topic-meta">Questions upcoming...</p>
        </div>
      ))}
    </div>
  </>;
}
