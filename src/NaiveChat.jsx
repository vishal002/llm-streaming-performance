// BEFORE: the streaming string lives in top-level state and setState fires on every token.
import { useEffect, useRef, useState } from 'react';
import { defaultPrompt, makeReport, seedMessages, streamTokens } from './mockStream.js';
import { Composer, Message, Shell, Sidebar } from './shared.jsx';
import { useRenderCount } from './stats.js';

export default function NaiveChat({ speed, cpu }) {
  useRenderCount('Chat container');
  const [messages, setMessages] = useState(seedMessages);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  async function send() {
    const id = Date.now();
    setMessages((m) => [...m, { id, role: 'user', text: draft.trim() || defaultPrompt }, { id: id + 1, role: 'assistant', text: '' }]);
    setDraft('');
    setBusy(true);
    for await (const tok of streamTokens(makeReport(id % 1000 + 1), speed)) {
      if (!alive.current) return;
      // One setState per token -> the whole tree re-renders and every message re-parses its Markdown.
      setMessages((m) => {
        const copy = m.slice();
        const last = copy[copy.length - 1];
        copy[copy.length - 1] = { ...last, text: last.text + tok };
        return copy;
      });
    }
    setBusy(false);
  }

  return (
    <Shell sidebar={<Sidebar />} composer={<Composer value={draft} onChange={setDraft} onSend={send} busy={busy} />}>
      {messages.map((m, i) => (
        <Message key={m.id} m={m} cpu={cpu} name={busy && i === messages.length - 1 ? 'Streaming message' : 'Older messages'} />
      ))}
    </Shell>
  );
}
