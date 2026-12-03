import { useEffect, useRef, useState } from 'react';
import RichText from '../lib/RichText.jsx';
const L = 'ABCDEF';

function FlagIcon({ filled = false }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'flag-icon is-filled' : 'flag-icon'}>
    <path d="M5 21V4m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0" />
  </svg>;
}

function QuestionPalette({ questions, answers, flagged, currentIndex, onSelect, onSubmit }) {
  const answeredCount = questions.filter((question) => (answers[question.id] || []).length > 0).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = flagged.size;

  return <section className="palette-card" aria-label="Question palette">
    <div className="palette-heading">
      <div><span className="eyebrow">YOUR PROGRESS</span><h2>Question Palette</h2></div>
      <span className="palette-total">{questions.length} total</span>
    </div>
    <div className="palette-summary">
      <span className="summary-answered"><b>{answeredCount}</b> Answered</span>
      <span className="summary-unanswered"><b>{unansweredCount}</b> Unanswered</span>
      <span className="summary-flagged"><b>{flaggedCount}</b> Flagged</span>
    </div>
    <div className="palette-grid" aria-label="Jump to a question">
      {questions.map((question, index) => {
        const isAnswered = (answers[question.id] || []).length > 0;
        const isFlagged = flagged.has(question.id);
        const isCurrent = currentIndex === index;
        const states = [isCurrent && 'current', isAnswered && 'answered', isFlagged && 'flagged'].filter(Boolean);
        const label = `Question ${index + 1}, ${isAnswered ? 'answered' : 'unanswered'}${isFlagged ? ', flagged' : ''}${isCurrent ? ', current' : ''}`;
        return <button
          type="button"
          key={question.id}
          className={`palette-number ${states.map((state) => `is-${state}`).join(' ')}`}
          aria-label={label}
          aria-current={isCurrent ? 'step' : undefined}
          onClick={() => onSelect(index)}
        >
          <span>{index + 1}</span>
          {isAnswered && <span className="palette-check" aria-hidden="true">&#10003;</span>}
          {isFlagged && <span className="palette-flag" aria-hidden="true"><FlagIcon filled /></span>}
        </button>;
      })}
    </div>
    <div className="palette-legend" aria-label="Palette legend">
      <span><i className="legend-dot legend-answered" />Answered</span>
      <span><i className="legend-dot legend-unanswered" />Unanswered</span>
      <span><i className="legend-dot legend-flagged" />Flagged</span>
      <span><i className="legend-dot legend-current" />Current</span>
    </div>
    <button type="button" className="button button-primary palette-submit" onClick={onSubmit}>Submit all <span aria-hidden="true">&#8594;</span></button>
  </section>;
}

export default function Quiz({ slug, topic, onFinish }) {
  const [quiz, setQuiz] = useState(null);
  const [err, setErr] = useState(false);
  const [ans, setAns] = useState({});
  const [flagged, setFlagged] = useState(() => new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const questionBodyRef = useRef(null);
  const previousIndexRef = useRef(null);

  useEffect(() => {
    fetch(`data/${slug}.json`).then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setQuiz).catch(() => setErr(true));
  }, [slug]);

  const questions = quiz
    ? (topic ? quiz.questions.filter((q) => (q.tag?.trim() || 'General') === topic) : quiz.questions)
    : [];
  const currentQuestion = questions[currentIndex];
  const done = questions.filter((q) => (ans[q.id] || []).length > 0).length;
  const total = questions.length;
  const unansweredCount = total - done;
  const flaggedCount = flagged.size;

  useEffect(() => {
    if (previousIndexRef.current !== null && previousIndexRef.current !== currentIndex) {
      if (questionBodyRef.current) questionBodyRef.current.scrollTop = 0;
    }
    previousIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    if (!total || confirmOpen || busy) return undefined;
    const onKeyDown = (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setCurrentIndex((index) => Math.max(0, index - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (currentIndex === total - 1) setConfirmOpen(true);
        else setCurrentIndex((index) => Math.min(total - 1, index + 1));
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault();
        toggleFlag(currentQuestion?.id);
      } else {
        const key = event.key.toUpperCase();
        const optionIndex = /^\d$/.test(event.key) ? Number(event.key) - 1 : L.indexOf(key);
        if (optionIndex >= 0 && optionIndex < (currentQuestion?.options.length || 0)) {
          event.preventDefault();
          pick(currentQuestion, optionIndex);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, currentQuestion, total, confirmOpen, busy]);

  function pick(question, optionIndex) {
    setAns((answers) => {
      const current = answers[question.id] || [];
      const next = question.multi
        ? (current.includes(optionIndex) ? current.filter((item) => item !== optionIndex) : [...current, optionIndex])
        : [optionIndex];
      return { ...answers, [question.id]: next };
    });
  }

  function clearAnswer(questionId) {
    setAns((answers) => {
      const next = { ...answers };
      delete next[questionId];
      return next;
    });
  }

  function toggleFlag(questionId) {
    if (!questionId) return;
    setFlagged((current) => {
      const next = new Set(current);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  function goNext() {
    if (currentIndex === total - 1) setConfirmOpen(true);
    else setCurrentIndex((index) => Math.min(total - 1, index + 1));
  }

  function requestSubmit() {
    setConfirmOpen(true);
  }

  async function submit() {
    setConfirmOpen(false);
    setBusy(true);
    try {
      // Answer key is fetched only after the student confirms submission.
      const key = await fetch(`data/${slug}.key.json`).then((r) => r.json());
      let score = 0, totalMarks = 0;
      const review = questions.map((q) => {
        const mine = (ans[q.id] || []).slice().sort();
        const correct = key[q.id].answer.map((c) => L.indexOf(c));
        const ok = mine.length > 0 && mine.length === correct.length && mine.every((v, i) => v === correct[i]);
        totalMarks += q.marks;
        if (ok) score += q.marks;
        return { ...q, mine, correct, ok, skipped: !mine.length, explanation: key[q.id].explanation };
      });
      onFinish({ name: topic ? `${quiz.name} · ${topic}` : quiz.name, score, totalMarks, review });
    } catch {
      alert('Could not load results. Try again.');
      setBusy(false);
    }
  }

  if (err) return <div className="empty-state"><b>Subject not found</b><a className="button button-secondary" href="#/">Go back</a></div>;
  if (!quiz) return <p className="loading-state">Loading questions...</p>;
  if (!currentQuestion) return <div className="empty-state"><b>No questions are available in this topic yet.</b><a className="button button-secondary" href={`#/topics/${slug}`}>Back to topics</a></div>;

  const currentAnswer = ans[currentQuestion.id] || [];
  const isFlagged = flagged.has(currentQuestion.id);

  return <>
    <div className="practice-layout">
      <section className="practice-main">
        <div className="session-bar">
          <div className="session-copy"><span className="eyebrow">PRACTICE SESSION</span><h1>{topic || quiz.name}</h1><p>{quiz.name}</p></div>
          <div className="progress-summary"><strong>{done}<span> / {total}</span></strong><small>answered</small></div>
          <div className="bar" role="progressbar" aria-label="Questions answered" aria-valuemin="0" aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${(done / total) * 100}%` }} /></div>
        </div>
        <article className="q question-card focused-question" key={currentQuestion.id}>
          <div className="question-card-head">
            <div className="qh"><span className="question-number">{String(currentIndex + 1).padStart(2, '0')}</span><span className="question-label">QUESTION {currentIndex + 1} OF {total}</span></div>
            <div className="question-actions"><span className="pill mark-pill">{currentQuestion.marks} mark{currentQuestion.marks > 1 ? 's' : ''}</span>
              {currentQuestion.multi && <span className="pill alt">Select all that apply</span>}
              <button type="button" className={`flag-button${isFlagged ? ' is-active' : ''}`} aria-pressed={isFlagged} aria-label={isFlagged ? 'Remove flag from this question' : 'Flag this question'} onClick={() => toggleFlag(currentQuestion.id)}><FlagIcon filled={isFlagged} /><span>{isFlagged ? 'Flagged' : 'Flag'}</span></button>
            </div>
          </div>
          <div className="question-body" ref={questionBodyRef} tabIndex={0} aria-label={`Question ${currentIndex + 1} content`}>
            <div className="qt question-text"><RichText text={currentQuestion.q} /></div>
            <div className="option-list">{currentQuestion.options.map((option, index) => {
              const selected = currentAnswer.includes(index);
              return <label key={index} className={`opt option-row${selected ? ' on' : ''}`}>
                <input type={currentQuestion.multi ? 'checkbox' : 'radio'} name={currentQuestion.id} checked={selected} onChange={() => pick(currentQuestion, index)} />
                <b className="option-letter">{L[index]}</b><span className="option-copy"><RichText text={option} /></span>{selected && <span className="selected-check" aria-label="Selected">&#10003;</span>}
              </label>;
            })}</div>
          </div>
          <div className="question-navigation">
            <button type="button" className="button button-secondary" disabled={currentIndex === 0} onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}>&#8592; Previous</button>
            <button type="button" className="clear-answer" disabled={!currentAnswer.length} onClick={() => clearAnswer(currentQuestion.id)}>Clear answer</button>
            <button type="button" className="button button-primary" onClick={goNext}>{currentIndex === total - 1 ? 'Submit' : 'Next'} <span aria-hidden="true">&#8594;</span></button>
          </div>
        </article>
      </section>
      <aside className="palette-desktop"><QuestionPalette questions={questions} answers={ans} flagged={flagged} currentIndex={currentIndex} onSelect={setCurrentIndex} onSubmit={requestSubmit} /></aside>
    </div>

    <button type="button" className="palette-mobile-trigger" onClick={() => setPaletteOpen(true)}>Questions <span>{done}/{total}</span></button>
    {paletteOpen && <div className="palette-drawer-backdrop" onClick={() => setPaletteOpen(false)}>
      <section className="palette-drawer" role="dialog" aria-modal="true" aria-label="Question palette" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-handle" /><div className="drawer-heading"><h2>Questions</h2><button type="button" className="drawer-close" aria-label="Close question palette" onClick={() => setPaletteOpen(false)}>×</button></div>
        <QuestionPalette questions={questions} answers={ans} flagged={flagged} currentIndex={currentIndex} onSelect={(index) => { setCurrentIndex(index); setPaletteOpen(false); }} onSubmit={() => { setPaletteOpen(false); requestSubmit(); }} />
      </section>
    </div>}

    {confirmOpen && <div className="modal-backdrop" onClick={() => setConfirmOpen(false)}>
      <section className="modal practice-confirm" role="dialog" aria-modal="true" aria-labelledby="submit-confirm-title" onClick={(event) => event.stopPropagation()}>
        <div className="confirm-icon" aria-hidden="true">?</div><h2 id="submit-confirm-title">Submit your answers?</h2>
        <p>You have <b>{unansweredCount} unanswered</b> and <b>{flaggedCount} flagged</b> questions. Submit anyway?</p>
        <div className="confirm-actions"><button type="button" className="button button-secondary" onClick={() => setConfirmOpen(false)}>Cancel</button><button type="button" className="button button-primary" disabled={busy} onClick={submit}>Submit answers</button></div>
      </section>
    </div>}
  </>;
}
