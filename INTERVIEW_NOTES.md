# Explaining llm-streaming-performance in an interview

## The 30-second pitch

"AI chat interfaces stream responses token by token, often every 10–50 milliseconds. The naive React approach calls `setState` for every token, which re-renders the whole chat and re-parses every Markdown message dozens of times a second. That blocks the main thread, so typing and scrolling lag. I built a demo that shows the problem and the fix side by side, with live metrics. The fix buffers tokens in a ref, flushes them to state once per animation frame, and isolates the streaming text in its own leaf component so nothing else re-renders. I also added incremental Markdown parsing, so only the unfinished block gets re-parsed."

Then offer to go deeper. Interviewers usually pick one thread to dig into.

## The problem, explained from first principles

The browser has one main thread for JavaScript, layout and painting. To show 60 frames per second, each frame has about **16.7 ms** of budget. If JavaScript runs longer than that, the browser can't paint or respond to input, and the user feels it as jank.

The cost of streaming is roughly **render frequency × amount of UI re-rendered × cost per render**. In the naive version, all three are bad:

- **Frequency:** one render per token, so 20–100 renders a second.
- **Amount re-rendered:** the streaming text lives in top-level state, so the parent re-renders, and with it the sidebar, the input box and every older message.
- **Cost per render:** each message runs a Markdown parser (`react-markdown` builds a syntax tree and then React elements), and tables are especially expensive.

With six older messages containing tables, a single token can trigger more work than fits in a frame. Tokens keep arriving, so the work piles up and the main thread never gets a break.

A point worth raising yourself: **React 18's automatic batching doesn't solve this.** Batching merges multiple state updates that happen in the *same task*. Each network chunk arrives in its *own* task (a separate `setTimeout` callback in the demo, a separate stream read in real apps), so each one still produces its own render.

## How the project is structured

- **`mockStream.js`** generates a realistic CH₄ leak-detection report (sites, emission rates, OGMP 2.0 findings, GFM tables) and streams it word by word through an async generator with randomized delays. No API key is needed, and the stream is reproducible.
- **`NaiveChat.jsx`** is the "before" implementation.
- **`OptimizedChat.jsx`** is the "after" implementation.
- **`shared.jsx`** holds the components both versions use: sidebar, message, input and Markdown renderer.
- **`stats.js`** and **`Metrics.jsx`** handle measurement.
- **`App.jsx`** holds the mode switch and the sliders for token speed and extra parse cost.

Using the same shared components in both modes is deliberate. The only difference between Before and After is *where state lives and how often it updates*, so the comparison is fair.

## The "before" flow

All messages, including the one being streamed, live in a single `messages` array in the chat container's state. For each token:

```js
for await (const tok of streamTokens(report, speed)) {
  setMessages((m) => {
    const copy = m.slice();
    const last = copy[copy.length - 1];
    copy[copy.length - 1] = { ...last, text: last.text + tok };
    return copy;
  });
}
```

Every `setMessages` re-renders the container, which re-renders `<Sidebar />`, every `<Message />` (none are memoized, so each re-parses its Markdown) and `<Composer />`. The input box's value is also held in this parent, so **typing alone** re-renders the whole chat, and typing *during* a stream competes with token renders for the same main thread. That's why the "typing delay" metric goes up.

## The "after" flow: three techniques

### 1. Buffer tokens in a ref and flush once per frame

```js
const buffer = useRef('');
const [text, setText] = useState('');

// stream: mutate the ref, no render
buffer.current += tok;

// flush loop: at most one render per frame
const flush = () => {
  if (buffer.current !== shown) { shown = buffer.current; setText(shown); }
  raf = requestAnimationFrame(flush);
};
```

Mutating a ref doesn't schedule a render. `requestAnimationFrame` runs right before the browser paints, so the UI updates at most once per frame no matter how fast tokens arrive. If tokens come every 10 ms, several are merged into one render. The `buffer.current !== shown` check skips frames where no new text arrived.

**Why `requestAnimationFrame` instead of a timer:** it lines up with the browser's paint, so no rendering work is wasted on frames that never display. It also pauses automatically in background tabs. A fixed 30–50 ms `setInterval` is a valid alternative if you want a constant update rate, and the README mentions it.

### 2. Isolate the streaming text in a leaf component

The streaming text lives *only* inside `<StreamingMessage />`. The parent's state changes just twice per response: when a request starts (`setJob`) and when it finishes (`onDone`). During the stream, only the leaf re-renders.

The other components are kept still with standard techniques:

- **`React.memo` on older messages, the sidebar and the input.** Older messages keep the same object identity because `setMessages(m => [...m, msg])` copies the array but not the items, so the memo comparison passes and they're skipped.
- **`useCallback` for `onSend` and `onDone`.** These use functional `setState` updates, so they need no dependencies and stay stable. Without this, memoized children would get new function props every render and re-render anyway.
- **Input state moved into `LocalComposer`.** Keystrokes update only the input component, never the chat.
- **`key={job.id}` on `StreamingMessage`.** Each response gets a fresh component instance and a fresh effect, so there's no leftover buffer from a previous stream.

When the stream ends, `onDone` commits the finished text to the parent's `messages` array once, and the message moves into the memoized history.

### 3. Incremental Markdown parsing (the "level 3" optimization)

Even with only one component re-rendering, that component re-parses the *entire* growing response every frame, so the cost grows as the text gets longer. The fix splits the text on blank lines (Markdown block boundaries):

```js
const cut = text.lastIndexOf('\n\n');
const done = text.slice(0, cut).split('\n\n'); // finished blocks
const tail = text.slice(cut + 2);               // block still being written
```

Finished blocks are rendered with a memoized Markdown component, and since their text never changes, they're parsed once. Only the tail is re-parsed each frame, so the cost per render stays small and roughly constant instead of growing with the response.

## How the measurement works

This part shows care, because **measuring performance must not change performance.**

- **Render counters** increment a plain object (`stats.renders[name]++`) during render. It's mutable module-level data, not React state, so counting doesn't cause extra renders.
- **FPS** comes from a continuous `requestAnimationFrame` loop that counts frames. When the main thread is blocked, frames are skipped and the count drops. It effectively measures how often the main thread was free to paint.
- **Typing delay** records the time from a keystroke to the next painted frame (`performance.now()` in the input handler, read again inside `requestAnimationFrame`).
- **`Metrics.jsx`** reads these values every 500 ms. It divides by the *actual* elapsed time rather than assuming exactly 500 ms, because a blocked main thread delays the timer itself.
- **`StrictMode` is off**, because in development it renders components twice and would double the counts.
- **The "extra parse cost" slider** busy-waits for a set number of milliseconds per Markdown parse. It simulates a slower laptop or phone, which makes the problem visible on fast developer machines.

## Trade-offs and limitations (be upfront about these)

- **The busy-wait is synthetic.** Real costs vary, so the numbers show the *shape* of the improvement, not exact production figures.
- **Splitting on `\n\n` is naive.** A fenced code block containing blank lines would be split incorrectly. A production version would use a block-aware parser or track open fences.
- **With slow tokens (50 ms), rAF flushing renders per token anyway**, because there's at most one token per frame. The gain then comes mostly from isolation and memoization.
- **Committing at the end** causes one full parse when the message moves into history. That's a single render, so it's acceptable.
- **Long conversations** would also need list virtualization, which the demo doesn't include.

## Questions you're likely to get

**"Why not just use `useDeferredValue` or `startTransition`?"**
They make renders *interruptible*, so urgent updates like typing can cut in front. But they don't reduce the amount of work: React still renders per token, it just yields more. They complement the fix rather than replace it. A good answer: "I'd buffer first to cut the work, then consider `useDeferredValue` on the Markdown text so parsing never blocks input."

**"Why not lodash `throttle`?"**
That works too. `requestAnimationFrame` is chosen because it's tied to paint timing and pauses in hidden tabs. Throttle at about 50 ms gives a steadier cadence. Either way, the key idea is to separate *receiving* data from *rendering* it.

**"Why not put the streaming text in Context?"**
Every component that consumes that context would re-render on every update, which repeats the original problem. Context suits values that change rarely. High-frequency data should live as close to where it's shown as possible.

**"Why use a ref instead of a module variable or external store?"**
A ref is scoped to the component instance. Two simultaneous streams won't interfere, and it's cleaned up on unmount. An external store with `useSyncExternalStore` is a good alternative when several components need the live text.

**"How would you do this with a real API?"**
Read the response with `fetch` and `response.body.getReader()` (or use Server-Sent Events), decode the chunks, and append them to the same ref buffer. Add an `AbortController` so a stream can be cancelled when the user stops it or leaves the page. The rendering side doesn't change.

**"What else would you do in production?"**
Virtualize long message lists, move Markdown parsing to a Web Worker for very long responses, memoize syntax highlighting for code blocks, and use the React Profiler and Chrome's Performance panel to confirm improvements on real devices.

**"How did you verify it works?"**
With the live metrics in the app. In Before mode, every component's render rate climbs and FPS drops. In After mode, only "Streaming message" renders, at most once per frame, and FPS stays near the display's refresh rate. I'd also back this up with a Chrome Performance recording showing fewer and shorter tasks.

## How to close

"The general lesson is to separate how often data arrives from how often the UI renders, and to keep fast-changing state as low in the component tree as possible. Those two ideas apply well beyond chat apps, for example to live dashboards, sensor feeds or collaborative editors." If you're interviewing with an energy or industrial company, it fits naturally to mention that the same pattern applies to real-time CH₄ sensor dashboards.