import { useEffect, useState } from 'react';
import { stats } from './stats.js';

const ORDER = ['Chat container', 'Sidebar', 'Input box', 'Older messages', 'Streaming message'];

// Polls the mutable stats twice a second; its own renders are not counted.
export default function Metrics() {
  const [s, setS] = useState({ fps: 60, rates: {}, lat: 0 });
  useEffect(() => {
    let last = { ...stats.renders }, frames = stats.frames, t = performance.now();
    const id = setInterval(() => {
      const now = performance.now(), dt = (now - t) / 1000, rates = {};
      for (const k of ORDER) rates[k] = ((stats.renders[k] || 0) - (last[k] || 0)) / dt;
      const l = stats.latencies;
      setS({ fps: (stats.frames - frames) / dt, rates, lat: l.length ? l.reduce((a, b) => a + b) / l.length : 0 });
      last = { ...stats.renders }; frames = stats.frames; t = now;
    }, 500);
    return () => clearInterval(id);
  }, []);

  const level = s.fps < 30 ? 'bad' : s.fps < 50 ? 'warn' : 'ok';
  return (
    <aside className="metrics">
      <div className={`gauge ${level}`}>
        <span className="fps">{Math.round(s.fps)}</span>
        <span>frames per second</span>
      </div>
      <p className="lat">Typing delay <strong>{s.lat.toFixed(0)} ms</strong></p>
      <h2>Renders per second</h2>
      {ORDER.map((k) => (
        <div className="row" key={k}>
          <span>{k}</span><strong>{Math.round(s.rates[k] || 0)}</strong>
          <i style={{ width: `${Math.min(100, (s.rates[k] || 0))}%` }} />
        </div>
      ))}
    </aside>
  );
}
