// Mutable, module-level stats. Written during render without causing renders.
export const stats = { renders: {}, latencies: [], frames: 0 };

export function useRenderCount(name) {
  stats.renders[name] = (stats.renders[name] || 0) + 1;
}

export function resetStats() {
  stats.renders = {};
  stats.latencies = [];
}

// Simulates a slower device: busy-waits on every Markdown parse.
export function burn(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {}
}

// Keystroke -> next painted frame. High values = laggy typing.
export function trackInput() {
  const t0 = performance.now();
  requestAnimationFrame(() => {
    stats.latencies.push(performance.now() - t0);
    if (stats.latencies.length > 30) stats.latencies.shift();
  });
}

(function countFrames() {
  stats.frames++;
  requestAnimationFrame(countFrames);
})();
