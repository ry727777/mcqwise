// Renders text with ```code blocks``` and `inline code` (handy for C questions).
export default function RichText({ text, inline }) {
  const parts = String(text).split(/```/);
  return parts.map((p, i) =>
    i % 2 ? (
      <pre key={i}><code>{p.replace(/^\n/, '').replace(/\n$/, '')}</code></pre>
    ) : (
      <span key={i} className="txt">
        {p.split(/`([^`]+)`/).map((s, j) => (j % 2 ? <code key={j}>{s}</code> : s))}
      </span>
    )
  );
}
