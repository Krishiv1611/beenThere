import type { PublicLibrary } from "./types.ts";

export type Fit = "direct" | "related";
export type Suggestion = { questionId: string; fit: Fit };
export type Candidate = { id: string; text: string; answers: string[]; notes?: string[]; words?: string };
export type MatchResult = { status: "found" | "none" | "failed"; suggestions: Suggestion[]; by: "ai" | "words"; /** The AI broke, so only the simple search was used. */ fallback?: true };

export const candidates = (lib: PublicLibrary, words: Record<string, string> = {}): Candidate[] =>
  // Every question has a seat, so every question can be found. An empty seat is an honest place to end.
  lib.questions.map((q) => ({ id: q.id, text: q.text, answers: q.answers.map((a) => a.english), notes: q.published.map((p) => p.covers), words: words[q.id] }));

const STOP = new Set("a an and any are ask be can could did do does for from had has have how i if im in is it me my of on or should that the their them there they this to was we what when where which who why will with would you your about am not dont doesnt want need".split(" "));
const stem = (w: string) => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ing|ers|er|ed|es|s)$/, "") : w.replace(/s$/, ""));
export const tokens = (s: string) => [...new Set(s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && !STOP.has(w)).map(stem))];

/** Plain word overlap, rare words counting more. The fallback, and the baseline the AI has to beat. */
export function matchWords(texts: string[], cands: Candidate[]): MatchResult {
  const docs = cands.map((c) => ({ id: c.id, main: new Set(tokens(c.text)), extra: new Set(tokens(c.words ?? "")) }));
  const idf = (w: string) => Math.log(1 + docs.length / (docs.filter((d) => d.main.has(w) || d.extra.has(w)).length || docs.length * 3));
  const best = new Map<string, number>(), order = new Map<string, number>();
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
      best.set(d.id, Math.max(best.get(d.id) ?? 0, score)); order.set(d.id, Math.max(order.get(d.id) ?? 0, score * trust));
    }
  }
  const suggestions = [...best].filter(([, s]) => s >= 0.29).sort((a, b) => order.get(b[0])! - order.get(a[0])!).slice(0, 3)
    .map(([questionId, s]): Suggestion => ({ questionId, fit: s >= 0.5 ? "direct" : "related" }));
  return { status: suggestions.length ? "found" : "none", suggestions, by: "words" };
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
    return [{ questionId: c.id, fit: r.fit }];
  });
  return [...ok.filter((r) => r.fit === "direct"), ...ok.filter((r) => r.fit === "related")].slice(0, 3);
}

export type AiCall = (texts: string[], cands: Candidate[]) => Promise<unknown>;

/** AI first. If it breaks, word match. If that finds nothing either, say the search failed, never "no answer". */
export async function match(texts: string[], cands: Candidate[], ai?: AiCall): Promise<MatchResult> {
  const clean = texts.map((t) => t.trim()).filter(Boolean);
  if (!clean.length || !cands.length) return { status: "none", suggestions: [], by: "words" };
  // Exactly one of our questions: nothing to work out.
  const same = cands.find((c) => clean.some((t) => tokens(t).join() === tokens(c.text).join() && tokens(t).length > 0));
  if (!ai) return withExact(matchWords(clean, cands), same);
  try {
    const suggestions = checkResults(await ai(clean, cands), cands);
    return withExact({ status: suggestions.length ? "found" : "none", suggestions, by: "ai" }, same);
  } catch {
    const w = withExact(matchWords(clean, cands), same);
    return w.status === "found" ? { ...w, fallback: true } : { ...w, status: "failed", fallback: true };
  }
}
function withExact(r: MatchResult, same?: Candidate): MatchResult {
  if (!same) return r;
  return { ...r, status: "found", suggestions: [{ questionId: same.id, fit: "direct" as const }, ...r.suggestions.filter((s) => s.questionId !== same.id)].slice(0, 3) };
}
