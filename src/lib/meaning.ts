/** How near two sentences are in meaning. A small open table of word meanings on our own server (content/word-table.md): no other company, no key, no waiting. */
import { readFileSync } from "node:fs";
import path from "node:path";

/** score: how near, from 0 to 1. touch: how near the best word that says something comes to a word of her film. Without it, "What did you think when" alone would make two questions look alike. least: the same for the word that has the worst partner, so one strange word shows. */
export type Near = (question: string, film: { question: string; english: string }, little: Set<string>) => { score: number; touch: number; least: number };
type Vec = Float64Array;
const length = (v: Vec) => Math.hypot(...v) || 1e-9;
const unit = (v: Vec) => { const n = length(v); return v.map((x) => x / n); };
const cos = (a: Vec, b: Vec) => { let n = 0; for (let k = 0; k < a.length; k++) n += a[k] * b[k]; return n; };
const clean = (s: string) => s.toLowerCase().replace(/’/g, "'");
/** Whole words for the comparison word by word: "won't" is "wo not", "dog's" is "dog". */
const single = (s: string) => [...new Set(clean(s).replace(/n't\b/g, " not").replace(/'\p{L}+/gu, "").match(/[\p{L}\p{N}]{2,}/gu) ?? [])];

function open(file: string): Near {
  const raw = readFileSync(file), at = 4 + raw.readUInt32LE(0), { size, words } = JSON.parse(raw.subarray(4, at).toString()) as { size: number; words: string[] }, row = 4 + size;
  if (raw.length !== at + words.length * row) throw new Error("the word table is not complete");
  const ids = new Map(words.map((w, i) => [w, i]));
  /** The longest known pieces of a word, as the model was made with. */
  const pieces = (w: string) => { const out: number[] = []; for (let i = 0; i < w.length;) { let j = w.length, id: number | undefined; for (; j > i; j--) if ((id = ids.get((i ? "##" : "") + w.slice(i, j))) !== undefined) break; if (id === undefined) return []; out.push(id); i = j; } return out; };
  const vec = (s: string) => { const v = new Float64Array(size); for (const w of clean(s).match(/\p{L}+|\p{N}+|[^\s\p{L}\p{N}]/gu) ?? []) for (const id of pieces(w)) { const o = at + id * row, scale = raw.readFloatLE(o); for (let k = 0; k < size; k++) v[k] += raw.readInt8(o + 4 + k) * scale; } return v; };
  return (question, film, little) => {
    const q = unit(vec(question)), all = `${film.question} ${film.english}`, whole = 0.7 * cos(q, unit(vec(film.question))) + 0.3 * cos(q, unit(vec(all)));
    // Does each word she was asked have a partner in her film? The table gives words that say little, such as "you", a short vector, so they count little.
    const hers = single(all).map((w) => ({ says: !little.has(w), v: unit(vec(w)) })); let sum = 0, of = 0, touch = 0, least = 1;
    for (const w of single(question)) {
      const v = vec(w), n = length(v), u = unit(v), says = !little.has(w); let best = 0, near = 0; of += n;
      for (const h of hers) { const c = cos(u, h.v); best = Math.max(best, c); if (h.says) near = Math.max(near, c); }
      sum += n * best; if (says) { touch = Math.max(touch, near); least = Math.min(least, near); }
    }
    return { score: of ? (whole + sum / of) / 2 : 0, touch, least };
  };
}
let table: Near | null | undefined;
/** null when the table does not load. The search then uses its word rule alone, and the server's log says so. */
export function meaning(): Near | null {
  if (table === undefined) try { table = open(path.join(process.cwd(), "content", "word-table.bin")); } catch (e) { console.error("The word table did not load, so the search uses its word rule alone:", e); table = null; }
  return table;
}
