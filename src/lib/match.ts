import type { PublicLibrary } from "./types.ts";

export type Fit = "direct" | "related";
/** why: the words that led here. The person's own, or the ones Claude found in our library. */
export type Suggestion = { questionId: string; fit: Fit; why?: string };
export type Candidate = { id: string; text: string; answers: string[]; notes?: string[]; words?: string };
/** none = Claude looked and nothing fits. unsure = only the simple search looked, and it can't know that. failed = Claude broke. */
export type MatchResult = { status: "found" | "none" | "unsure" | "failed"; suggestions: Suggestion[]; by: "ai" | "words" | "exact"; /** Claude broke, so only the simple search was used. */ fallback?: true };

/** Somebody who may be in danger is shown a person to reach first, whatever the search finds. */
export const inDanger = (texts: string[]) => texts.some((t) => /suicid|\b(kill|hurt|harm)(ing)? myself\b|\bend(ing)? my life\b|\bwant to die\b|\bdon['’]?t want to live\b/i.test(t));

export const candidates = (lib: PublicLibrary, words: Record<string, string> = {}): Candidate[] =>
  // Every question has a seat, so every question can be found. An empty seat is an honest place to end.
  lib.questions.map((q) => ({ id: q.id, text: q.text, answers: q.answers.map((a) => a.english), notes: q.published.map((p) => p.covers), words: words[q.id] }));

const STOP = new Set("a an and any are ask at be can could did do does for from had has have how i if im in is it me my of on or should that the their them there they this to was we what when where which who why will with would you your about am not dont doesnt want need".split(" "));
// A meeting is not about meeting people, so that word stays whole.
const stem = (w: string) => (/^meetings?$/.test(w) ? "meeting" : w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ing|ers|er|ed|es|s)$/, "") : w.replace(/s$/, ""));
export const tokens = (s: string) => [...new Set(s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && !STOP.has(w)).map(stem))];

type Doc = { id: string; main: Set<string>; extra: Set<string> };
const sharedWords = (text: string, d: Doc) => [...new Set((text.match(/[\p{L}\p{N}]+(?:['’]\p{L}+)*/gu) ?? []).filter((w) => tokens(w).some((t) => d.main.has(t) || d.extra.has(t))))].join(", ");

/** Plain word overlap, rare words counting more. The fallback, and the baseline the AI has to beat. */
export function matchWords(texts: string[], cands: Candidate[]): MatchResult {
  const docs: Doc[] = cands.map((c) => ({ id: c.id, main: new Set(tokens(c.text)), extra: new Set(tokens(c.words ?? "")) }));
  const idf = (w: string) => Math.log(1 + docs.length / (docs.filter((d) => d.main.has(w) || d.extra.has(w)).length || docs.length * 3));
  const best = new Map<string, number>(), order = new Map<string, number>(), from = new Map<string, string>();
  for (const [n, t] of texts.entries()) {
    // The final reading comes first. A quick one is often half a sentence, so it can add a suggestion but not lead.
    const ws = tokens(t), trust = n === 0 ? 1 : 0.4;
    // Words nobody uses still count against a match, so "Do you like to cook?" finds nothing.
    const total = ws.reduce((a, w) => a + (docs.some((d) => d.main.has(w) || d.extra.has(w)) ? idf(w) : 1.2), 0) || 1;
    for (const d of docs) {
      const s = ws.reduce((a, w) => a + (d.main.has(w) ? idf(w) : d.extra.has(w) ? idf(w) * 0.8 : 0), 0) / total;
      // Between equals, the question whose own words are mostly there wins: "Where should I sit in class?" is about sitting.
      const whole = s && [...d.main].filter((w) => ws.includes(w)).length / (d.main.size || 1);
      const score = s + whole * 0.1;
      if (score >= (best.get(d.id) ?? 0)) { best.set(d.id, score); from.set(d.id, t); }
      order.set(d.id, Math.max(order.get(d.id) ?? 0, score * trust));
    }
  }
  const suggestions = [...best].filter(([, s]) => s >= 0.29).sort((a, b) => order.get(b[0])! - order.get(a[0])!).slice(0, 3)
    .map(([questionId, s]): Suggestion => ({ questionId, fit: s >= 0.5 ? "direct" : "related", why: sharedWords(from.get(questionId)!, docs.find((d) => d.id === questionId)!) }));
  return { status: suggestions.length ? "found" : "unsure", suggestions, by: "words" };
}

const norm = (s: string) => s.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();

/** Keeps only results that name a real question and quote words really there. */
export function checkResults(raw: unknown, cands: Candidate[]): Suggestion[] {
  const list = (raw as { results?: unknown })?.results;
  if (!Array.isArray(list)) throw new Error("bad matcher output");
  const seen = new Set<string>();
  const ok = list.flatMap((r: { question_id?: unknown; fit?: unknown; quote?: unknown }): Suggestion[] => {
    const c = cands.find((x) => x.id === r?.question_id);
    const quote = typeof r?.quote === "string" ? norm(r.quote) : "";
    if (!c || seen.has(c.id) || (r.fit !== "direct" && r.fit !== "related") || quote.split(" ").length < 2 || !tokens(quote).length) return [];
    if (![c.text, ...c.answers, ...(c.notes ?? [])].some((t) => norm(t).includes(quote))) return [];
    seen.add(c.id);
    return [{ questionId: c.id, fit: r.fit, why: (r.quote as string).replace(/\s+/g, " ").trim().slice(0, 120) }];
  });
  return [...ok.filter((r) => r.fit === "direct"), ...ok.filter((r) => r.fit === "related")].slice(0, 3);
}

export type AiCall = (texts: string[], cands: Candidate[]) => Promise<unknown>;

/** The reason for our log. A broken answer can hold what the person asked, so it is never written down. */
const reason = (e: unknown) => { const m = e instanceof Error ? e.message : "unknown"; return e instanceof SyntaxError || /parse/i.test(m) ? "unreadable answer" : m.slice(0, 200); };

/** Our own question, word for word: found at once. Otherwise Claude, if there is a key. If it breaks, the simple search. Only Claude may say "none". */
export async function match(texts: string[], cands: Candidate[], ai?: AiCall): Promise<MatchResult> {
  const clean = texts.map((t) => t.trim()).filter(Boolean);
  if (!clean.length || !cands.length) return { status: "none", suggestions: [], by: "words" };
  const same = cands.find((c) => clean.some((t) => tokens(t).join() === tokens(c.text).join() && tokens(t).length > 0));
  const simple = matchWords(clean, cands);
  if (same) return { status: "found", suggestions: [{ questionId: same.id, fit: "direct" as const }, ...simple.suggestions.filter((s) => s.questionId !== same.id)].slice(0, 3), by: "exact" };
  if (!ai) return simple;
  try {
    const raw = await ai(clean, cands), suggestions = checkResults(raw, cands);
    if (!suggestions.length && (raw as { results: unknown[] }).results.length) throw new Error("only made-up results");
    return { status: suggestions.length ? "found" : "none", suggestions, by: "ai" };
  } catch (e) {
    console.error(`matcher: ${reason(e)}`);
    return { ...simple, status: simple.status === "found" ? "found" : "failed", fallback: true };
  }
}
