// AFTER: tokens go into a ref buffer, flushed once per animation frame,
// inside an isolated <StreamingMessage /> leaf. Parents and older messages stay still.
import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultPrompt, makeReport, seedMessages, streamTokens } from './mockStream.js';
import { LocalComposer, Markdown, MemoMarkdown, MemoMessage, MemoSidebar, Shell } from './shared.jsx';
import { useRenderCount } from './stats.js';

// Level 3: only the last (unfinished) Markdown block is re-parsed; finished blocks are memoised.
function IncrementalMarkdown({ text, cpu }) {
  const cut = text.lastIndexOf('\n\n');
  const done = cut < 0 ? [] : text.slice(0, cut).split('\n\n');
  const tail = cut < 0 ? text : text.slice(cut + 2);
  return (
    <>
      {done.map((block, i) => <MemoMarkdown key={i} text={block} cpu={cpu} />)}
      <Markdown text={tail} cpu={cpu} />
    </>
  );
}

function StreamingMessage({ job, speed, cpu, incremental, onDone }) {
  useRenderCount('Streaming message');
  const buffer = useRef('');
  const [text, setText] = useState('');

  useEffect(() => {
    let alive = true;
    let shown = '';
    let raf;
    const flush = () => {
      if (buffer.current !== shown) { shown = buffer.current; setText(shown); }
      raf = requestAnimationFrame(flush); // at most one render per frame (~16 ms)
    };
    raf = requestAnimationFrame(flush);
    (async () => {
      for await (const tok of streamTokens(job.report, speed)) {
        if (!alive) return;
        buffer.current += tok; // mutate, no render
      }
      if (alive) { cancelAnimationFrame(raf); onDone({ id: job.id, role: 'assistant', text: buffer.current }); }
    })();
    return () => { alive = false; cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="msg assistant">
      {incremental ? <IncrementalMarkdown text={text} cpu={cpu} /> : <Markdown text={text} cpu={cpu} />}
    </div>
  );
}

export default function OptimizedChat({ speed, cpu, incremental }) {
  useRenderCount('Chat container');
  const [messages, setMessages] = useState(seedMessages);
  const [job, setJob] = useState(null);

  const onSend = useCallback((text) => {
    const id = Date.now();
    setMessages((m) => [...m, { id, role: 'user', text: text.trim() || defaultPrompt }]);
    setJob({ id: id + 1, report: makeReport(id % 1000 + 1) });
  }, []);

  const onDone = useCallback((msg) => {
    setMessages((m) => [...m, msg]);
    setJob(null);
  }, []);

  return (
    <Shell sidebar={<MemoSidebar />} composer={<LocalComposer onSend={onSend} busy={!!job} />}>
      {messages.map((m) => <MemoMessage key={m.id} m={m} cpu={cpu} name="Older messages" />)}
      {job && <StreamingMessage key={job.id} job={job} speed={speed} cpu={cpu} incremental={incremental} onDone={onDone} />}
    </Shell>
  );
}
