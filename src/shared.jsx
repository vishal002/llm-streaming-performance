import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { burn, trackInput, useRenderCount } from './stats.js';

export function Markdown({ text, cpu }) {
  burn(cpu); // every parse costs `cpu` ms extra, like a slow laptop
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>;
}
export const MemoMarkdown = memo(Markdown);

export function Sidebar() {
  useRenderCount('Sidebar');
  return (
    <aside className="sidebar">
      <h2>Sites</h2>
      <ul>{['Permian', 'Eagle Ford', 'Marcellus', 'Bakken', 'Haynesville'].map((b) => <li key={b}>{b}</li>)}</ul>
    </aside>
  );
}
export const MemoSidebar = memo(Sidebar);

export function Message({ m, cpu, name }) {
  useRenderCount(name);
  return (
    <div className={`msg ${m.role}`}>
      {m.role === 'user' ? <p>{m.text}</p> : <Markdown text={m.text} cpu={cpu} />}
    </div>
  );
}
export const MemoMessage = memo(Message);

export function Composer({ value, onChange, onSend, busy }) {
  useRenderCount('Input box');
  return (
    <div className="composer">
      <input
        value={value}
        placeholder="Type here while the report streams to feel the lag"
        onChange={(e) => { trackInput(); onChange(e.target.value); }}
        onKeyDown={(e) => e.key === 'Enter' && !busy && onSend()}
      />
      <button onClick={onSend} disabled={busy}>{busy ? 'Streaming…' : 'Request report'}</button>
    </div>
  );
}

// Input owns its own state, so keystrokes never re-render the chat.
export const LocalComposer = memo(function LocalComposer({ onSend, busy }) {
  const [v, setV] = useState('');
  return <Composer value={v} onChange={setV} busy={busy} onSend={() => { onSend(v); setV(''); }} />;
});

export function Shell({ sidebar, composer, children }) {
  return (
    <div className="chat">
      {sidebar}
      <section className="thread">
        {/* column-reverse keeps the view pinned to the newest text without scroll code */}
        <div className="scroll"><div>{children}</div></div>
        {composer}
      </section>
    </div>
  );
}
