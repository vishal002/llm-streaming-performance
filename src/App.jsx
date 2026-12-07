import { useState } from 'react';
import NaiveChat from './NaiveChat.jsx';
import OptimizedChat from './OptimizedChat.jsx';
import Metrics from './Metrics.jsx';
import { resetStats } from './stats.js';

export default function App() {
  const [mode, setMode] = useState('before');
  const [speed, setSpeed] = useState(20);
  const [cpu, setCpu] = useState(2);
  const [incremental, setIncremental] = useState(true);
  const pick = (m) => { resetStats(); setMode(m); };

  return (
    <div className="app">
      <header>
        <h1>Streaming a methane report without UI jank</h1>
        <div className="modes" role="group" aria-label="Rendering strategy">
          <button aria-pressed={mode === 'before'} onClick={() => pick('before')}>Before: setState per token</button>
          <button aria-pressed={mode === 'after'} onClick={() => pick('after')}>After: buffered and isolated</button>
        </div>
        <div className="controls">
          <label>Token every {speed} ms
            <input type="range" min="5" max="50" value={speed} onChange={(e) => setSpeed(+e.target.value)} /></label>
          <label>Extra parse cost {cpu} ms
            <input type="range" min="0" max="8" value={cpu} onChange={(e) => setCpu(+e.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={incremental} disabled={mode === 'before'}
            onChange={(e) => setIncremental(e.target.checked)} /> Re-parse only the last Markdown block</label>
        </div>
      </header>
      <main>
        {mode === 'before'
          ? <NaiveChat key="before" speed={speed} cpu={cpu} />
          : <OptimizedChat key="after" speed={speed} cpu={cpu} incremental={incremental} />}
        <Metrics />
      </main>
    </div>
  );
}
