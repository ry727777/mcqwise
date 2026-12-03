import { useState, useEffect, lazy, Suspense } from 'react';
import Home from './pages/Home.jsx';
import Quiz from './pages/Quiz.jsx';
import Result from './pages/Result.jsx';
import Topics from './pages/Topics.jsx';
import { SITE_NAME } from './config.js';
const Admin = lazy(() => import('./pages/AdminNew.jsx'));

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const on = () => { setHash(location.hash); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);

  const [route, query = ''] = hash.slice(1).split('?');
  const [, page, slug] = route.split('/');
  const topic = new URLSearchParams(query).get('topic');
  let view;
  if (page === 'quiz' && slug) view = <Quiz key={`${slug}-${topic || ''}`} slug={slug} topic={topic} onFinish={(r) => { setResult(r); location.hash = '#/result'; }} />;
  else if (page === 'topics' && slug) view = <Topics slug={slug} />;
  else if (page === 'result') view = result ? <Result result={result} /> : <Home />;
  else if (page === 'admin') view = <Suspense fallback={<p className="loading-state">Loading...</p>}><Admin /></Suspense>;
  else view = <Home />;

  return (
    <div className={page === 'quiz' ? 'app-shell quiz-app' : 'app-shell'}>
      <header className="site-header">
        <div className="nav-shell">
          <a href="#/" className="brand" aria-label={`${SITE_NAME} home`}>
            <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M17.8 2.8 7.2 17h7l-.8 12.2L25 14.8h-7.4l.2-12Z" /></svg></span>
            <span className="brand-copy"><strong>{SITE_NAME}</strong><small>Computer science, made clearer</small></span>
          </a>
          <div className="nav-actions" aria-label="Account actions coming soon">
            <span className="nav-ghost">Sign in</span>
            <span className="nav-primary">Sign up</span>
          </div>
        </div>
      </header>
      <main className="site-main">{view}</main>
      <footer className="site-footer"><span>Made for curious minds <span className="footer-heart">&#9829;</span></span><span>&#169; {new Date().getFullYear()} {SITE_NAME} <i /> <a href="#/admin">Admin</a></span></footer>
    </div>
  );
}
