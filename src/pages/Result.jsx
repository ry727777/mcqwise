import { useState } from 'react';
import RichText from '../lib/RichText.jsx';
const L = 'ABCDEF';

export default function Result({ result }) {
  const { name, score, totalMarks, review } = result;
  const [filter, setFilter] = useState('all');
  const right = review.filter((r) => r.ok).length;
  const skipped = review.filter((r) => r.skipped).length;
  const wrong = review.length - right - skipped;
  const pct = Math.round((score / totalMarks) * 100);
  const shown = review.map((r, n) => ({ ...r, n })).filter((r) => filter === 'all' || (filter === 'wrong' ? !r.ok : r.ok));

  return <>
    <section className="result-hero">
      <div className="score-ring" style={{ '--score': `${pct}%` }}><div><strong>{pct}<small>%</small></strong><span>score</span></div></div>
      <div className="result-copy"><span className="eyebrow">PRACTICE COMPLETE</span><h1>{pct >= 80 ? 'Brilliant work!' : pct >= 50 ? 'You are making progress!' : 'Every try makes you stronger!'}</h1><p>{name} · You showed up and gave it a go. Keep building on what you know.</p><a className="button button-primary" href="#/">Try another subject <span aria-hidden="true">&#8594;</span></a></div>
    </section>
    <section className="score-tiles" aria-label="Your results">
      <div className="score-tile tile-score"><span>Total score</span><strong>{score}<small> / {totalMarks}</small></strong></div>
      <div className="score-tile tile-correct"><span>Correct</span><strong>{right}</strong></div>
      <div className="score-tile tile-wrong"><span>Wrong</span><strong>{wrong}</strong></div>
      <div className="score-tile tile-skipped"><span>Skipped</span><strong>{skipped}</strong></div>
    </section>
    <div className="review-heading"><div><span className="eyebrow">LEARN FROM EVERY ANSWER</span><h2>Question review</h2></div><div className="tabs">
      {[['all', 'All'], ['wrong', 'Wrong / Skipped'], ['right', 'Correct']].map(([k, t]) => (
        <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{t}</button>
      ))}
    </div></div>
    {shown.map((r) => (
      <article key={r.id} className={'q review-card ' + (r.ok ? 'good' : 'bad')}>
        <div className="qh"><span className="question-number">{String(r.n + 1).padStart(2, '0')}</span><span className="question-label">QUESTION {r.n + 1}</span>
          <span className={'pill ' + (r.ok ? 'g' : 'r')}>{r.ok ? `+${r.marks} marks` : r.skipped ? 'Skipped' : 'Try again'}</span></div>
        <div className="qt question-text"><RichText text={r.q} /></div>
        {r.options.map((o, i) => {
          const isC = r.correct.includes(i), isM = r.mine.includes(i);
          const cls = isC ? ' correct' : isM ? ' wrongpick' : '';
          return (
            <div key={i} className={'opt static option-row' + cls}>
              <b className="option-letter">{L[i]}</b><span className="option-copy"><RichText text={o} /></span>
              <em>{isC && isM ? 'Your answer · correct' : isC ? 'Correct answer' : isM ? 'Your answer' : ''}</em>
            </div>
          );
        })}
        {r.explanation && <p className="expl"><span aria-hidden="true">&#10022;</span><RichText text={r.explanation} /></p>}
      </article>
    ))}
    {!shown.length && <div className="empty-state"><b>Nothing to show here</b><p>Keep practicing to fill out your review.</p></div>}
  </>;
}
