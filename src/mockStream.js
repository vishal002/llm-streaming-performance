// Mock LLM: streams a methane (CH4) LDAR report token by token. No API key needed.
const sites = ['Permian Pad 14', 'Permian Pad 22', 'Eagle Ford CS-3', 'Marcellus WP-7', 'Bakken Tank Farm B',
  'Haynesville GP-2', 'DJ Basin Well 9', 'Anadarko CS-11', 'San Juan Well 41', 'Uinta Pad 5'];
const sources = ['Tank thief hatch', 'Compressor rod packing', 'Pneumatic controller', 'Unlit flare',
  'Wellhead connector', 'Separator dump valve'];

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const defaultPrompt = 'Summarise this week’s CH₄ leak survey across our upstream sites.';

export function makeReport(seed = 7) {
  const r = rng(seed);
  let total = 0;
  let md = `## CH₄ leak detection summary\n\nOptical gas imaging and continuous sensor data from ${sites.length} upstream sites were reviewed against **OGMP 2.0** Level 4/5 reporting expectations.\n\n| Site | Likely source | CH₄ (kg/h) | Action |\n|---|---|---:|---|\n`;
  for (const s of sites) {
    const v = r() * 40;
    total += v;
    md += `| ${s} | ${sources[Math.floor(r() * sources.length)]} | ${v.toFixed(1)} | ${v > 20 ? 'Repair within 5 days' : 'Monitor'} |\n`;
  }
  md += `\nTotal measured rate is **${total.toFixed(1)} kg/h**, roughly ${(total * 8.76).toFixed(0)} t CH₄ per year if left unrepaired.\n\n### Key findings\n\n`;
  md += `- Tank hatches and unlit flares account for most of the volume, consistent with super-emitter behaviour.\n`;
  md += `- Pneumatic controllers are frequent but small; replacing them with electric or instrument-air units removes the source entirely.\n`;
  md += `- Sites with continuous sensors detected leaks a median of ${(2 + r() * 5).toFixed(1)} days earlier than quarterly OGI surveys.\n\n`;
  md += `### Recommended next steps\n\n1. Prioritise repairs above 20 kg/h and re-survey within 30 days.\n2. Reconcile site-level measurements with source-level inventory estimates.\n3. Report the reconciled totals in the next OGMP 2.0 submission.\n\n`;
  md += `> Rates are point-in-time estimates; intermittent sources such as tank flashing may be under-represented.\n`;
  return md;
}

export async function* streamTokens(text, delayMs) {
  const tokens = text.match(/\S+\s*|\s+/g) || [];
  for (const t of tokens) {
    await new Promise((res) => setTimeout(res, delayMs * (0.5 + Math.random())));
    yield t;
  }
}

export const seedMessages = [1, 2, 3].flatMap((n) => [
  { id: n * 10, role: 'user', text: defaultPrompt },
  { id: n * 10 + 1, role: 'assistant', text: makeReport(n * 97) },
]);
