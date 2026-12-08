# llm-streaming-performance
 
**Live demo:** [vishal002.github.io/llm-streaming-performance](https://vishal002.github.io/llm-streaming-performance/)

![Before vs after: FPS and typing while streaming a methane report](demo2%20(1).gif)
 
Smooth LLM streaming in React: a before/after demo cutting re-renders with ref buffering and render isolation.
 
A runnable before/after demo of a common problem in AI chat UIs. An LLM emits a token every 10–50 ms. If every network chunk calls `setState`, React re-renders the whole chat tree 20–100 times a second and re-parses every Markdown message, so typing and scrolling lag.
 
The mock assistant streams a methane (CH₄) leak detection report for oil and gas sites, with GFM tables, so Markdown parsing is realistically expensive. No API key needed.
 
## Run it
 
```bash
npm install
npm run dev
```
 
Click **Request report**, then type in the input box while it streams. Switch between **Before** and **After** and watch the FPS gauge, typing delay and renders per second.
 
Sliders: token interval (5–50 ms) and extra parse cost (0–8 ms per Markdown parse, to simulate a slower laptop).
 
## What changes
 
| | Before (`NaiveChat.jsx`) | After (`OptimizedChat.jsx`) |
|---|---|---|
| Where tokens go | `setState` on every chunk | Appended to a `useRef` buffer |
| Render cadence | Once per token | At most once per animation frame (`requestAnimationFrame`) |
| Where the streaming string lives | Top-level `messages` state | Local state in `<StreamingMessage />` |
| Sidebar, input, older messages | Re-render on every token | Memoised, don't re-render |
| Input state | Owned by the chat parent | Owned by the input itself |
| Markdown | Every message re-parsed per token | Optional: only the last unfinished block re-parsed |
 
When the stream ends, the finished text is committed to the parent's message list once.
 
## Doesn't React 18 already batch updates?
 
Automatic batching merges updates that happen in the same task. Each network chunk arrives in its own task (here, its own `setTimeout`), so each still produces a render. Buffering across frames is what actually reduces the render rate.
 
## Results
 
Measure on your own machine and fill this in (token interval 20 ms, parse cost 2 ms):
 
| | FPS while streaming | Typing delay | Chat container renders/s |
|---|---|---|---|
| Before | | | |
| After | | | |
 
## Files
 
- `src/NaiveChat.jsx`: the problem
- `src/OptimizedChat.jsx`: ref buffer, rAF flush, isolated leaf, incremental Markdown
- `src/shared.jsx`: sidebar, messages, input, Markdown renderer
- `src/Metrics.jsx` and `src/stats.js`: FPS, typing delay, render counters (mutable, so measuring doesn't cause renders)
- `src/mockStream.js`: fake CH₄ report generator and token stream
 
## Notes
 
- `StrictMode` is off so dev-mode double renders don't distort the counters.
- With slow tokens (50 ms) a rAF flush ends up rendering per token anyway; a 30–50 ms `setInterval` flush is the alternative if you want a fixed cadence.
- The incremental parser splits on blank lines, which is fine for this report but would need care with fenced code blocks.
 
## Deploy to GitHub Pages
 
The live demo is hosted at https://vishal002.github.io/llm-streaming-performance/. To publish changes:
 
```bash
npm run deploy
```
 
This builds the app and pushes `dist` to the `gh-pages` branch (`vite.config.js` uses `base: './'` so asset paths work under the repo path).
 